import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest } from '../../worker/src/index.js';
import { resetJwksCache } from '../../worker/src/access.js';
import { d1, accessKit, fakeFetch, ctx, validPayload } from './helpers.js';

const SITE = 'https://site.example';
let db, kit;

const baseEnv = (over = {}) => ({
  DB: db,
  ENVIRONMENT: 'production',
  ALLOWED_ORIGINS: SITE,
  RATE_LIMIT_SALT: 'salt',
  RESEND_API_KEY: 're_test',
  ENQUIRY_TO_EMAIL: 'team@example.com',
  ENQUIRY_FROM_EMAIL: 'site@example.com',
  ACCESS_TEAM_DOMAIN: kit.team,
  ACCESS_AUD: kit.aud,
  ADMIN_EMAILS: 'owner@example.com',
  ...over
});

const post = (body, { origin = SITE, ip = '203.0.113.7', type = 'application/json' } = {}) =>
  new Request('https://api.example/api/inquiries', {
    method: 'POST',
    headers: { 'content-type': type, origin, 'cf-connecting-ip': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  });

const adminGet = async (path) =>
  new Request(`https://api.example${path}`, { headers: { 'cf-access-jwt-assertion': await kit.sign() } });

beforeEach(async () => {
  db = d1();
  kit = kit || (await accessKit());
  resetJwksCache();
});

test('valid enquiry is saved to the database before 201 is returned', async () => {
  const f = fakeFetch({ jwks: kit.jwks });
  const c = ctx();
  const res = await handleRequest(post(validPayload()), baseEnv(), c, { fetch: f });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.match(body.reference, /^[0-9A-F]{8}$/);
  const row = await db.prepare('SELECT * FROM inquiries').first();
  assert.equal(row.name, 'Asha Patil');
  assert.equal(row.status, 'NEW');
  assert.equal(row.lang, 'mr');
  assert.ok(row.consent_at);
  await c.flush();
  assert.equal((await db.prepare('SELECT email_status FROM inquiries').first()).email_status, 'SENT');
});

test('CRITICAL: email provider unavailable → inquiry still stored and visible in the admin dashboard', async () => {
  for (const emailOk of [false, 'throw']) {
    db = d1();
    const f = fakeFetch({ jwks: kit.jwks, emailOk, emailStatus: 503 });
    const c = ctx();
    const res = await handleRequest(post(validPayload()), baseEnv(), c, { fetch: f });
    assert.equal(res.status, 201, 'visitor still gets success because the record is saved');
    await c.flush();

    const row = await db.prepare('SELECT * FROM inquiries').first();
    assert.equal(row.email_status, 'FAILED');
    assert.equal(row.email_attempts, 1);
    assert.ok(row.email_next_attempt_at, 'a retry is scheduled');

    const list = await handleRequest(await adminGet('/api/admin/inquiries'), baseEnv({ DB: db }), ctx(), { fetch: f });
    assert.equal(list.status, 200);
    const { items } = await list.json();
    assert.equal(items.length, 1);
    assert.equal(items[0].id, row.id);
    assert.equal(items[0].email_status, 'FAILED');
  }
});

test('database failure returns 500 and never reports success', async () => {
  const broken = { prepare: (sql) => (/^\s*INSERT INTO inquiries/i.test(sql) ? { bind: () => ({ run: async () => { throw new Error('D1 down'); } }) } : db.prepare(sql)) };
  const res = await handleRequest(post(validPayload()), baseEnv({ DB: broken }), ctx(), { fetch: fakeFetch({ jwks: kit.jwks }) });
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { ok: false, error: 'storage_failed' });
});

test('email not configured: inquiry is stored and stays PENDING (no send attempted)', async () => {
  const f = fakeFetch({ jwks: kit.jwks });
  const c = ctx();
  const res = await handleRequest(post(validPayload()), baseEnv({ RESEND_API_KEY: '' }), c, { fetch: f });
  assert.equal(res.status, 201);
  await c.flush();
  assert.equal(f.emailCalls().length, 0);
  assert.equal((await db.prepare('SELECT email_status FROM inquiries').first()).email_status, 'PENDING');
});

test('validation errors return field codes and store nothing', async () => {
  const res = await handleRequest(post(validPayload({ phone: 'abc', message: 'short' })), baseEnv(), ctx(), { fetch: fakeFetch({ jwks: kit.jwks }) });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.error, 'validation');
  assert.equal(body.fields.phone, 'invalid');
  assert.equal(body.fields.message, 'tooShort');
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM inquiries').first()).n, 0);
});

test('spam (honeypot / too fast) gets a generic rejection and stores nothing', async () => {
  for (const over of [{ website: 'http://spam' }, { startedAt: Date.now() }]) {
    const res = await handleRequest(post(validPayload(over)), baseEnv(), ctx(), { fetch: fakeFetch({ jwks: kit.jwks }) });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { ok: false, error: 'rejected' });
  }
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM inquiries').first()).n, 0);
});

test('origin allowlist: other origins 403; production without allowlist fails closed (503)', async () => {
  const f = fakeFetch({ jwks: kit.jwks });
  assert.equal((await handleRequest(post(validPayload(), { origin: 'https://evil.example' }), baseEnv(), ctx(), { fetch: f })).status, 403);
  assert.equal((await handleRequest(post(validPayload(), { origin: '' }), baseEnv(), ctx(), { fetch: f })).status, 403);
  assert.equal((await handleRequest(post(validPayload()), baseEnv({ ALLOWED_ORIGINS: '' }), ctx(), { fetch: f })).status, 503);
  // Development without an allowlist is permitted for local work.
  assert.equal((await handleRequest(post(validPayload()), baseEnv({ ALLOWED_ORIGINS: '', ENVIRONMENT: 'development' }), ctx(), { fetch: f })).status, 201);
});

test('CORS preflight is answered only for allowed origins', async () => {
  const pre = (origin) => new Request('https://api.example/api/inquiries', { method: 'OPTIONS', headers: { origin } });
  const ok = await handleRequest(pre(SITE), baseEnv(), ctx());
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get('access-control-allow-origin'), SITE);
  const bad = await handleRequest(pre('https://evil.example'), baseEnv(), ctx());
  assert.equal(bad.headers.get('access-control-allow-origin'), null);
});

test('415 for non-JSON, 405 for GET, 413 for oversized body, 400 for broken JSON', async () => {
  const f = fakeFetch({ jwks: kit.jwks });
  assert.equal((await handleRequest(post('a=b', { type: 'application/x-www-form-urlencoded' }), baseEnv(), ctx(), { fetch: f })).status, 415);
  assert.equal((await handleRequest(new Request('https://api.example/api/inquiries'), baseEnv(), ctx())).status, 405);
  assert.equal((await handleRequest(post({ ...validPayload(), message: 'x'.repeat(20_000) }), baseEnv(), ctx(), { fetch: f })).status, 413);
  assert.equal((await handleRequest(post('{broken', {}), baseEnv(), ctx(), { fetch: f })).status, 400);
});

test('rate limit persists in D1: 6th request from one IP within 10 min is 429; raw IP never stored', async () => {
  const f = fakeFetch({ jwks: kit.jwks });
  const statuses = [];
  for (let i = 0; i < 6; i++) statuses.push((await handleRequest(post(validPayload()), baseEnv(), ctx(), { fetch: f })).status);
  assert.deepEqual(statuses, [201, 201, 201, 201, 201, 429]);
  // A different IP is unaffected.
  assert.equal((await handleRequest(post(validPayload(), { ip: '198.51.100.1' }), baseEnv(), ctx(), { fetch: f })).status, 201);
  const keys = (await db.prepare('SELECT key FROM rate_limits').all()).results.map((r) => r.key);
  assert.ok(keys.every((k) => /^[0-9a-f]{64}$/.test(k) && !k.includes('203.0.113.7')));
});

test('health check and unknown routes', async () => {
  assert.equal((await handleRequest(new Request('https://api.example/api/health'), baseEnv(), ctx())).status, 200);
  assert.equal((await handleRequest(new Request('https://api.example/api/nope'), baseEnv(), ctx())).status, 404);
});
