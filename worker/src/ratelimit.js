/**
 * Fixed-window rate limit stored in D1, so it holds across Worker isolates
 * (the old in-memory limiter did not). Keys are salted SHA-256 hashes of the
 * client IP: raw IPs are never written to the database.
 *
 * Cost: one D1 write per public submission, plus a periodic cleanup in the
 * scheduled handler. Put a Cloudflare WAF rate-limiting rule in front as well
 * (see docs/SECURITY.md) — that stops floods before they reach the Worker.
 */

export const WINDOW_MS = 10 * 60 * 1000;
export const MAX_PER_WINDOW = 5;

export async function hashKey(ip, salt) {
  const data = new TextEncoder().encode(`${salt || ''}:${ip || 'unknown'}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Returns true when this request exceeds the limit. Counts the request either way. */
export async function isRateLimited(db, key, now = Date.now()) {
  const windowStart = now - (now % WINDOW_MS);
  const row = await db
    .prepare(
      `INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
       ON CONFLICT (key, window_start) DO UPDATE SET count = count + 1
       RETURNING count`
    )
    .bind(key, windowStart)
    .first();
  return Number(row?.count || 0) > MAX_PER_WINDOW;
}

export async function pruneRateLimits(db, now = Date.now()) {
  await db.prepare('DELETE FROM rate_limits WHERE window_start < ?1').bind(now - 2 * WINDOW_MS).run();
}
