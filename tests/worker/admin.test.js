import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest } from '../../worker/src/index.js';
import { resetJwksCache } from '../../worker/src/access.js';
import { createInquiry } from '../../worker/src/inquiries.js';
import { d1, accessKit, fakeFetch, ctx, validPayload } from './helpers.js';

let db, kit, f;
const env = (over = {}) => ({
  DB: db, ENVIRONMENT: 'production', ALLOWED_ORIGINS: 'https://site.example',
  ACCESS_TEAM_DOMAIN: kit.team, ACCESS_AUD: kit.aud, ADMIN_EMAILS: 'owner@example.com, Second@Example.com', ...over
});

const API = 'https://admin.example';
async function call(method, path, { token, body, headers = {} } = {}) {
  const h = { ...headers };
  if (token !== null) h['cf-access-jwt-assertion'] = token ?? (await kit.sign());
  if (method !== 'GET') { h['x-requested-with'] ??= 'inbrowntown-admin'; h.origin ??= API; }
  if (body !== undefined) h['content-type'] = 'application/json';
  return handleRequest(new Request(API + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }), env(), ctx(), { fetch: f });
}

async function seed(n = 3, over = {}) {
  const ids = [];
  for (let i = 0; i < n; i++) {
    const row = await createInquiry(db, { ...validPayload({ name: `Person ${i}`, business: `Biz ${i}`, ...over }), lang: 'en' },
      { now: new Date(Date.UTC(2026, 10, 1 + i)) });
    ids.push(row.id);
  }
  return ids;
}

beforeEach(async () => {
  db = d1();
  kit = kit || (await accessKit());
  f = fakeFetch({ jwks: kit.jwks });
  resetJwksCache();
});

/* ---------- Authentication & authorisation ---------- */

test('direct API access without a Cloudflare Access identity is rejected (401) on every admin route', async () => {
  const [id] = await seed(1);
  const routes = [['GET', '/api/admin/me'], ['GET', '/api/admin/stats'], ['GET', '/api/admin/inquiries'],
    ['GET', '/api/admin/inquiries/export.csv'], ['GET', `/api/admin/inquiries/${id}`],
    ['PATCH', `/api/admin/inquiries/${id}`, { status: 'CLOSED' }], ['DELETE', `/api/admin/inquiries/${id}`],
    ['POST', `/api/admin/inquiries/${id}/retry-email`]];
  for (const [m, p, body] of routes) {
    const res = await call(m, p, { token: null, body });
    assert.equal(res.status, 401, `${m} ${p}`);
    assert.deepEqual(await res.json(), { ok: false, error: 'unauthorized' });
  }
  assert.equal((await db.prepare('SELECT status FROM inquiries').first()).status, 'NEW', 'nothing changed');
});

test('forged, tampered, wrong-audience, wrong-issuer, expired and future tokens are rejected', async () => {
  const good = await kit.sign();
  const [h, p, s] = good.split('.');
  const tamperedPayload = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(p, 'base64url')), email: 'owner@example.com', aud: [kit.aud], exp: 9999999999 })).toString('base64url');
  const cases = {
    'signed by another key': await kit.sign({}, { key: kit.otherKey }),
    'tampered payload': `${h}.${tamperedPayload}.${s}`,
    'wrong audience': await kit.sign({ aud: ['someone-else'] }),
    'wrong issuer': await kit.sign({ iss: 'https://evil.cloudflareaccess.com' }),
    expired: await kit.sign({ exp: Math.floor(Date.now() / 1000) - 3600 }),
    'not yet valid': await kit.sign({ nbf: Math.floor(Date.now() / 1000) + 3600 }),
    'alg none': `${Buffer.from(JSON.stringify({ alg: 'none', kid: 'kid-1' })).toString('base64url')}.${p}.`,
    'unknown kid': await kit.sign({}, { header: { kid: 'nope' } }),
    garbage: 'not.a.jwt',
    'two parts': 'abc.def'
  };
  for (const [name, token] of Object.entries(cases)) {
    const res = await call('GET', '/api/admin/inquiries', { token });
    assert.equal(res.status, 401, name);
  }
});

test('a valid Access identity that is not in ADMIN_EMAILS is forbidden (403)', async () => {
  const res = await call('GET', '/api/admin/inquiries', { token: await kit.sign({ email: 'intern@example.com' }) });
  assert.equal(res.status, 403);
});

test('allowlist matching is case-insensitive and /me returns the identity', async () => {
  const res = await call('GET', '/api/admin/me', { token: await kit.sign({ email: 'second@example.com' }) });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, email: 'second@example.com' });
});

test('admin API is unavailable (503) — not open — when Access is not configured', async () => {
  const res = await handleRequest(new Request(`${API}/api/admin/inquiries`, { headers: { 'cf-access-jwt-assertion': await kit.sign() } }),
    env({ ACCESS_AUD: '' }), ctx(), { fetch: f });
  assert.equal(res.status, 503);
});

test('CSRF: state-changing requests without the admin header, or cross-site, are refused', async () => {
  const [id] = await seed(1);
  const attempts = [
    { 'x-requested-with': '' },
    { origin: 'https://evil.example' },
    { 'sec-fetch-site': 'cross-site' }
  ];
  for (const headers of attempts) {
    const res = await call('PATCH', `/api/admin/inquiries/${id}`, { body: { status: 'CLOSED' }, headers });
    assert.equal(res.status, 403, JSON.stringify(headers));
  }
  assert.equal((await db.prepare('SELECT status FROM inquiries').first()).status, 'NEW');
});

test('no direct record access with malformed ids; unknown ids are 404', async () => {
  for (const id of ["1' OR '1'='1", '../../etc', '00000000-0000-4000-8000-000000000000']) {
    const res = await call('GET', `/api/admin/inquiries/${encodeURIComponent(id)}`);
    assert.equal(res.status, 404, id);
  }
});

/* ---------- Inquiry management ---------- */

test('stats count active inquiries by status', async () => {
  const ids = await seed(3);
  await call('PATCH', `/api/admin/inquiries/${ids[0]}`, { body: { status: 'CONTACTED' } });
  await call('PATCH', `/api/admin/inquiries/${ids[1]}`, { body: { archived: true } });
  const { counts } = await (await call('GET', '/api/admin/stats')).json();
  assert.equal(counts.total, 2);
  assert.equal(counts.NEW, 1);
  assert.equal(counts.CONTACTED, 1);
  assert.equal(counts.archived, 1);
});

test('list: newest first, status filter, search, date range and keyset pagination', async () => {
  const ids = await seed(5);
  await call('PATCH', `/api/admin/inquiries/${ids[2]}`, { body: { status: 'IN_PROGRESS' } });

  let body = await (await call('GET', '/api/admin/inquiries')).json();
  assert.deepEqual(body.items.map((r) => r.name), ['Person 4', 'Person 3', 'Person 2', 'Person 1', 'Person 0']);
  assert.equal('message' in body.items[0], false, 'list view does not ship full messages');

  body = await (await call('GET', '/api/admin/inquiries?status=IN_PROGRESS')).json();
  assert.deepEqual(body.items.map((r) => r.id), [ids[2]]);

  body = await (await call('GET', '/api/admin/inquiries?q=biz%203')).json();
  assert.deepEqual(body.items.map((r) => r.name), ['Person 3']);

  body = await (await call('GET', '/api/admin/inquiries?q=%25')).json();
  assert.equal(body.items.length, 0, 'LIKE wildcards in the search box are treated literally');

  body = await (await call('GET', '/api/admin/inquiries?from=2026-11-02&to=2026-11-04')).json();
  assert.deepEqual(body.items.map((r) => r.name), ['Person 2', 'Person 1']);

  const p1 = await (await call('GET', '/api/admin/inquiries?limit=2')).json();
  const p2 = await (await call('GET', `/api/admin/inquiries?limit=2&cursor=${encodeURIComponent(p1.nextCursor)}`)).json();
  const p3 = await (await call('GET', `/api/admin/inquiries?limit=2&cursor=${encodeURIComponent(p2.nextCursor)}`)).json();
  assert.deepEqual([...p1.items, ...p2.items, ...p3.items].map((r) => r.name), ['Person 4', 'Person 3', 'Person 2', 'Person 1', 'Person 0']);
  assert.equal(p3.nextCursor, null);
});

test('detail, status update and internal notes; invalid patches rejected', async () => {
  const [id] = await seed(1);
  const detail = await (await call('GET', `/api/admin/inquiries/${id}`)).json();
  assert.equal(detail.inquiry.message.startsWith('We would like'), true);

  const upd = await (await call('PATCH', `/api/admin/inquiries/${id}`, { body: { status: 'CONTACTED', notes: 'Called on Monday' } })).json();
  assert.equal(upd.inquiry.status, 'CONTACTED');
  assert.equal(upd.inquiry.notes, 'Called on Monday');

  for (const body of [{ status: 'DONE' }, { notes: 42 }, { archived: 'yes' }, {}, [], { name: 'hacker' }]) {
    assert.equal((await call('PATCH', `/api/admin/inquiries/${id}`, { body })).status, 400, JSON.stringify(body));
  }
  assert.equal((await call('PATCH', `/api/admin/inquiries/${id}`, { body: { notes: 'x'.repeat(10_000) } })).status, 200);
  assert.equal((await db.prepare('SELECT length(notes) n FROM inquiries').first()).n, 4000, 'notes capped');
});

test('archive → unarchive; permanent delete only after archiving', async () => {
  const [id] = await seed(1);
  assert.equal((await call('DELETE', `/api/admin/inquiries/${id}`)).status, 409, 'must archive first');

  await call('PATCH', `/api/admin/inquiries/${id}`, { body: { archived: true } });
  let body = await (await call('GET', '/api/admin/inquiries')).json();
  assert.equal(body.items.length, 0, 'archived hidden from the default view');
  body = await (await call('GET', '/api/admin/inquiries?archived=archived')).json();
  assert.equal(body.items.length, 1);

  assert.equal((await call('DELETE', `/api/admin/inquiries/${id}`)).status, 200);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM inquiries').first()).n, 0);
  assert.equal((await call('GET', `/api/admin/inquiries/${id}`)).status, 404);
});

test('CSV export: filtered, BOM for Excel, quoted, and neutralises formula injection', async () => {
  await seed(1, { name: '=HYPERLINK("http://evil","x")', message: 'Line one, "quoted"\nline two of the message' });
  const res = await call('GET', '/api/admin/inquiries/export.csv');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/csv/);
  assert.match(res.headers.get('content-disposition'), /attachment; filename="inbrowntown-inquiries-\d{4}-\d{2}-\d{2}\.csv"/);
  const bytes = new Uint8Array(await res.arrayBuffer());
  assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf], 'UTF-8 BOM so Excel reads Devanagari');
  const text = new TextDecoder().decode(bytes);
  assert.ok(text.includes(`"'=HYPERLINK(""http://evil"",""x"")"`), 'formula prefixed with apostrophe');
  assert.ok(text.includes('"Line one, ""quoted""\nline two of the message"'));
  const empty = await (await call('GET', '/api/admin/inquiries/export.csv?status=CLOSED')).text();
  assert.equal(empty.trim().split('\r\n').length, 1, 'header only');
});

test('error responses never leak internals', async () => {
  const res = await handleRequest(new Request(`${API}/api/admin/inquiries`, { headers: { 'cf-access-jwt-assertion': await kit.sign() } }),
    env({ DB: { prepare() { throw new Error('SQLITE_ERROR: secret table detail'); } } }), ctx(), { fetch: f });
  assert.equal(res.status, 500);
  const text = await res.text();
  assert.equal(text.includes('SQLITE'), false);
});
