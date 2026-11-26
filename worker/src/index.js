/**
 * INBrownTown inquiry API — Cloudflare Worker.
 *
 * Public:  POST /api/inquiries            save an enquiry (D1), then notify by email
 *          GET  /api/health               liveness + D1 check
 * Admin (Cloudflare Access JWT verified on EVERY request, see access.js):
 *          GET    /api/admin/me
 *          GET    /api/admin/stats
 *          GET    /api/admin/inquiries               ?status&archived&q&from&to&limit&cursor
 *          GET    /api/admin/inquiries/export.csv    same filters
 *          GET    /api/admin/inquiries/:id
 *          PATCH  /api/admin/inquiries/:id           { status?, notes?, archived? }
 *          DELETE /api/admin/inquiries/:id           permanent; archived records only
 *          POST   /api/admin/inquiries/:id/retry-email
 * Static admin UI is served from worker/admin via Workers static assets.
 * Scheduled (cron): retry email outbox, prune rate-limit rows, optional retention purge.
 * Full reference: docs/API_DOCUMENTATION.md
 */
import { validateEnquiry } from './validation.js';
import { json, error, readJson, isJson, withSecurityHeaders } from './http.js';
import { hashKey, isRateLimited, pruneRateLimits } from './ratelimit.js';
import { verifyAccess } from './access.js';
import { attemptNotification, emailConfigured, processOutbox } from './email.js';
import { toCsv } from './csv.js';
import {
  STATUSES, NOTES_MAX, createInquiry, listInquiries, countByStatus, getInquiry,
  updateInquiry, deleteInquiry, exportInquiries, requeueEmail
} from './inquiries.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ADMIN_HEADER = 'x-requested-with';
const ADMIN_HEADER_VALUE = 'inbrowntown-admin';

const isProduction = (env) => env.ENVIRONMENT === 'production';
const allowedOrigins = (env) => (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);

/* ---------------- Public: create inquiry ---------------- */

function corsHeaders(origin, env) {
  if (!origin || !allowedOrigins(env).includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin'
  };
}

function checkOrigin(request, env) {
  const list = allowedOrigins(env);
  const origin = request.headers.get('origin');
  if (!list.length) {
    // Fail closed in production: the allowlist must be configured.
    return isProduction(env) ? 'origin_not_configured' : null;
  }
  if (!origin || !list.includes(origin)) return 'forbidden';
  return null;
}

async function createInquiryRoute(request, env, ctx, deps) {
  const origin = request.headers.get('origin');
  const cors = corsHeaders(origin, env);
  const respond = (status, body) => json(status, body, cors);

  const originProblem = checkOrigin(request, env);
  if (originProblem === 'origin_not_configured') return respond(503, { ok: false, error: 'not_configured' });
  if (originProblem) return respond(403, { ok: false, error: 'forbidden' });
  if (!isJson(request)) return respond(415, { ok: false, error: 'unsupported_media_type' });

  const key = await hashKey(request.headers.get('cf-connecting-ip'), env.RATE_LIMIT_SALT);
  if (await isRateLimited(env.DB, key, deps.now())) return respond(429, { ok: false, error: 'rate_limited' });

  let raw;
  try {
    raw = await readJson(request);
  } catch (e) {
    return e.code === 'TOO_LARGE' ? respond(413, { ok: false, error: 'too_large' }) : respond(400, { ok: false, error: 'invalid_json' });
  }

  const result = validateEnquiry(raw, deps.now());
  if (!result.ok) {
    // Spam gets a generic answer so bots learn nothing about the checks.
    return respond(400, { ok: false, error: result.spam ? 'rejected' : 'validation', fields: result.spam ? undefined : result.errors });
  }

  let row;
  try {
    // The record is written BEFORE we answer success. This is the source of truth.
    row = await createInquiry(env.DB, result.data, { now: new Date(deps.now()) });
  } catch (e) {
    console.error('[inquiry] database write failed:', e?.message);
    return respond(500, { ok: false, error: 'storage_failed' });
  }

  // Email is best-effort and separate: a provider outage never affects the saved record.
  if (emailConfigured(env)) {
    ctx.waitUntil(attemptNotification(env.DB, { ...row, email_attempts: 0 }, env, deps.fetch, new Date(deps.now())));
  }
  return respond(201, { ok: true, reference: row.id.slice(0, 8).toUpperCase() });
}

/* ---------------- Admin ---------------- */

function csrfProblem(request) {
  if (['GET', 'HEAD'].includes(request.method)) return null;
  // A custom header cannot be sent cross-site without a CORS preflight, and the
  // admin API never answers preflights — so a forged cross-site request fails here.
  if (request.headers.get(ADMIN_HEADER) !== ADMIN_HEADER_VALUE) return 'csrf_header_missing';
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return 'cross_origin';
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return 'cross_site';
  return null;
}

function parseFilters(url) {
  const p = url.searchParams;
  const status = p.get('status') || '';
  const archived = ['active', 'archived', 'all'].includes(p.get('archived')) ? p.get('archived') : 'active';
  const date = (v) => (v && /^\d{4}-\d{2}-\d{2}/.test(v) && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : '');
  return {
    status: STATUSES.includes(status) ? status : '',
    archived,
    q: (p.get('q') || '').trim().slice(0, 80),
    from: date(p.get('from')),
    to: date(p.get('to'))
  };
}

function validatePatch(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'invalid' };
  const patch = {};
  if ('status' in body) {
    if (!STATUSES.includes(body.status)) return { error: 'invalid_status' };
    patch.status = body.status;
  }
  if ('notes' in body) {
    if (typeof body.notes !== 'string') return { error: 'invalid_notes' };
    patch.notes = body.notes.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, NOTES_MAX);
  }
  if ('archived' in body) {
    if (typeof body.archived !== 'boolean') return { error: 'invalid_archived' };
    patch.archived = body.archived;
  }
  if (!Object.keys(patch).length) return { error: 'empty_patch' };
  return { patch };
}

async function adminRoute(request, env, url, deps) {
  const auth = await verifyAccess(request, env, { fetchImpl: deps.fetch, now: deps.now() });
  if (!auth.ok) {
    // Reason codes are logged for the developer; the response stays generic.
    console.warn(`[admin] access denied: ${auth.reason}`);
    return error(auth.status, auth.status === 503 ? 'unavailable' : auth.status === 403 ? 'forbidden' : 'unauthorized');
  }
  if (request.method === 'OPTIONS') return error(405, 'method_not_allowed');
  const csrf = csrfProblem(request);
  if (csrf) return error(403, 'forbidden');

  const path = url.pathname.replace(/\/+$/, '');
  const db = env.DB;

  if (path === '/api/admin/me' && request.method === 'GET') return json(200, { ok: true, email: auth.email });

  if (path === '/api/admin/stats' && request.method === 'GET') {
    return json(200, { ok: true, counts: await countByStatus(db), emailConfigured: emailConfigured(env) });
  }

  if (path === '/api/admin/inquiries' && request.method === 'GET') {
    const filters = parseFilters(url);
    const page = await listInquiries(db, filters, { limit: url.searchParams.get('limit'), cursor: url.searchParams.get('cursor') });
    return json(200, { ok: true, ...page });
  }

  if (path === '/api/admin/inquiries/export.csv' && request.method === 'GET') {
    const rows = await exportInquiries(db, parseFilters(url));
    console.log(`[admin] ${auth.email} exported ${rows.length} rows`);
    const stamp = new Date(deps.now()).toISOString().slice(0, 10);
    return withSecurityHeaders(new Response(toCsv(rows), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="inbrowntown-inquiries-${stamp}.csv"`
      }
    }));
  }

  const m = path.match(/^\/api\/admin\/inquiries\/([^/]+)(\/retry-email)?$/);
  if (m) {
    const id = m[1];
    if (!UUID_RE.test(id)) return error(404, 'not_found');

    if (m[2]) {
      if (request.method !== 'POST') return error(405, 'method_not_allowed');
      return (await requeueEmail(db, id, new Date(deps.now()))) ? json(200, { ok: true }) : error(409, 'not_failed');
    }
    if (request.method === 'GET') {
      const row = await getInquiry(db, id);
      return row ? json(200, { ok: true, inquiry: row }) : error(404, 'not_found');
    }
    if (request.method === 'PATCH') {
      if (!isJson(request)) return error(415, 'unsupported_media_type');
      let body;
      try { body = await readJson(request); } catch { return error(400, 'invalid_json'); }
      const { patch, error: problem } = validatePatch(body);
      if (problem) return error(400, problem);
      const row = await updateInquiry(db, id, patch, new Date(deps.now()));
      if (!row) return error(404, 'not_found');
      console.log(`[admin] ${auth.email} updated ${id}: ${Object.keys(patch).join(',')}`);
      return json(200, { ok: true, inquiry: row });
    }
    if (request.method === 'DELETE') {
      const existing = await getInquiry(db, id);
      if (!existing) return error(404, 'not_found');
      if (!existing.archived_at) return error(409, 'archive_first');
      await deleteInquiry(db, id);
      console.log(`[admin] ${auth.email} permanently deleted ${id}`);
      return json(200, { ok: true });
    }
    return error(405, 'method_not_allowed');
  }
  return error(404, 'not_found');
}

/* ---------------- Entry points ---------------- */

export async function handleRequest(request, env, ctx, deps = {}) {
  const d = { fetch: deps.fetch || fetch, now: deps.now || Date.now };
  const url = new URL(request.url);
  try {
    if (url.pathname === '/api/inquiries' || url.pathname === '/api/inquiries/') {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: corsHeaders(request.headers.get('origin'), env) });
      }
      if (request.method !== 'POST') return error(405, 'method_not_allowed', {});
      return await createInquiryRoute(request, env, ctx, d);
    }
    if (url.pathname.startsWith('/api/admin/')) return await adminRoute(request, env, url, d);
    if (url.pathname === '/api/health' && request.method === 'GET') {
      await env.DB.prepare('SELECT 1').first();
      return json(200, { ok: true });
    }
    return error(404, 'not_found');
  } catch (e) {
    // Never leak stack traces or SQL to the client.
    console.error('[api] unhandled error:', e?.message);
    return error(500, 'internal_error');
  }
}

export async function handleScheduled(env, deps = {}) {
  const now = new Date((deps.now || Date.now)());
  const outbox = await processOutbox(env.DB, env, deps.fetch || fetch, now);
  await pruneRateLimits(env.DB, now.getTime());
  let purged = 0;
  const days = Number(env.ARCHIVE_RETENTION_DAYS || 0);
  if (days > 0) {
    // Optional: permanently remove archived records older than the agreed retention period.
    const cutoff = new Date(now.getTime() - days * 86_400_000).toISOString();
    const res = await env.DB.prepare('DELETE FROM inquiries WHERE archived_at IS NOT NULL AND archived_at < ?1').bind(cutoff).run();
    purged = Number(res.meta?.changes || 0);
  }
  console.log(`[cron] outbox ${JSON.stringify(outbox)} purged ${purged}`);
  return { outbox, purged };
}

export default {
  fetch: (request, env, ctx) => handleRequest(request, env, ctx),
  scheduled: (event, env, ctx) => ctx.waitUntil(handleScheduled(env))
};
