/**
 * Cloudflare Access identity verification for every admin request.
 *
 * Cloudflare Access sits in front of the admin URL and only lets approved
 * people through. It then adds a signed JWT in the `Cf-Access-Jwt-Assertion`
 * header. We do NOT trust that Access is configured correctly — the Worker
 * re-verifies the token itself:
 *   1. RS256 signature against the team's public keys (JWKS),
 *   2. `aud` contains this application's AUD tag (ACCESS_AUD),
 *   3. `iss` is our team domain (ACCESS_TEAM_DOMAIN),
 *   4. `exp` / `nbf` are valid (60 s clock skew allowed),
 *   5. the `email` claim is in the ADMIN_EMAILS allowlist (defence in depth).
 * Any failure → 401/403. There is no bypass switch.
 */

const CLOCK_SKEW_S = 60;
const JWKS_TTL_MS = 60 * 60 * 1000;
let jwksCache = { url: '', at: 0, keys: [] };

const b64urlToBytes = (s) => {
  const pad = s.length % 4 === 2 ? '==' : s.length % 4 === 3 ? '=' : '';
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const decodeJson = (s) => JSON.parse(new TextDecoder().decode(b64urlToBytes(s)));

export const teamOrigin = (domain) => `https://${String(domain || '').replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;

async function getKeys(env, fetchImpl, now) {
  const url = `${teamOrigin(env.ACCESS_TEAM_DOMAIN)}/cdn-cgi/access/certs`;
  if (jwksCache.url === url && now - jwksCache.at < JWKS_TTL_MS && jwksCache.keys.length) return jwksCache.keys;
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error('jwks_unavailable');
  const { keys = [] } = await res.json();
  jwksCache = { url, at: now, keys };
  return keys;
}

export function resetJwksCache() {
  jwksCache = { url: '', at: 0, keys: [] };
}

/**
 * Verifies the request's Access JWT.
 * Returns { ok: true, email } or { ok: false, status, reason }.
 */
export async function verifyAccess(request, env, { fetchImpl = fetch, now = Date.now() } = {}) {
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD || !env.ADMIN_EMAILS) {
    return { ok: false, status: 503, reason: 'access_not_configured' };
  }
  const token = request.headers.get('cf-access-jwt-assertion');
  if (!token) return { ok: false, status: 401, reason: 'missing_token' };

  const parts = token.split('.');
  if (parts.length !== 3) return { ok: false, status: 401, reason: 'malformed_token' };

  let header, payload;
  try {
    header = decodeJson(parts[0]);
    payload = decodeJson(parts[1]);
  } catch {
    return { ok: false, status: 401, reason: 'malformed_token' };
  }
  if (header.alg !== 'RS256' || !header.kid) return { ok: false, status: 401, reason: 'bad_algorithm' };

  let keys;
  try {
    keys = await getKeys(env, fetchImpl, now);
  } catch {
    return { ok: false, status: 503, reason: 'jwks_unavailable' };
  }
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    // Keys rotate: refresh once before rejecting.
    resetJwksCache();
    try { keys = await getKeys(env, fetchImpl, now); } catch { return { ok: false, status: 503, reason: 'jwks_unavailable' }; }
    jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) return { ok: false, status: 401, reason: 'unknown_key' };
  }

  let valid = false;
  try {
    const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlToBytes(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  } catch {
    valid = false;
  }
  if (!valid) return { ok: false, status: 401, reason: 'bad_signature' };

  const nowS = Math.floor(now / 1000);
  const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!aud.includes(env.ACCESS_AUD)) return { ok: false, status: 401, reason: 'bad_audience' };
  if (payload.iss !== teamOrigin(env.ACCESS_TEAM_DOMAIN)) return { ok: false, status: 401, reason: 'bad_issuer' };
  if (typeof payload.exp !== 'number' || payload.exp + CLOCK_SKEW_S < nowS) return { ok: false, status: 401, reason: 'expired' };
  if (typeof payload.nbf === 'number' && payload.nbf - CLOCK_SKEW_S > nowS) return { ok: false, status: 401, reason: 'not_yet_valid' };

  const email = String(payload.email || '').toLowerCase();
  const allowed = env.ADMIN_EMAILS.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!email || !allowed.includes(email)) return { ok: false, status: 403, reason: 'not_an_admin' };

  return { ok: true, email };
}
