/** Small HTTP helpers shared by all routes. */

export const MAX_BODY_BYTES = 16 * 1024;

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Cache-Control': 'no-store'
};

export function json(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...SECURITY_HEADERS, ...extraHeaders }
  });
}

export const error = (status, code, extra = {}) => json(status, { ok: false, error: code, ...extra });

/** Reads a JSON body with a hard size cap. Throws { code: 'TOO_LARGE' | 'INVALID_JSON' }. */
export async function readJson(request, max = MAX_BODY_BYTES) {
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared > max) throw Object.assign(new Error('too large'), { code: 'TOO_LARGE' });
  const text = await request.text();
  if (new TextEncoder().encode(text).length > max) throw Object.assign(new Error('too large'), { code: 'TOO_LARGE' });
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw Object.assign(new Error('invalid json'), { code: 'INVALID_JSON' });
  }
}

export const isJson = (request) => (request.headers.get('content-type') || '').toLowerCase().includes('application/json');

/** Adds the same security headers to any response (used for CSV downloads). */
export function withSecurityHeaders(response) {
  const r = new Response(response.body, response);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) r.headers.set(k, v);
  return r;
}
