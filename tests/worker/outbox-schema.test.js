import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleScheduled } from '../../worker/src/index.js';
import { createInquiry, RETRY_MINUTES, MAX_EMAIL_ATTEMPTS, updateInquiry } from '../../worker/src/inquiries.js';
import { buildEmail } from '../../worker/src/email.js';
import { d1, fakeFetch, validPayload } from './helpers.js';

const env = (db, over = {}) => ({
  DB: db, RESEND_API_KEY: 're_test', ENQUIRY_TO_EMAIL: 'a@example.com, b@example.com', ENQUIRY_FROM_EMAIL: 'site@example.com', ...over
});

test('scheduled retry: a failed notification is retried with backoff and eventually sent', async () => {
  const db = d1();
  const t0 = Date.UTC(2026, 10, 26, 10, 0);
  const row = await createInquiry(db, { ...validPayload(), lang: 'hi' }, { now: new Date(t0) });

  let r = await handleScheduled(env(db), { fetch: fakeFetch({ emailOk: false }), now: () => t0 });
  assert.deepEqual(r.outbox, { processed: 1, sent: 0, failed: 1 });
  let rec = await db.prepare('SELECT * FROM inquiries').first();
  assert.equal(rec.email_status, 'FAILED');
  assert.equal(rec.email_next_attempt_at, new Date(t0 + RETRY_MINUTES[0] * 60_000).toISOString());

  // Not due yet → nothing happens.
  r = await handleScheduled(env(db), { fetch: fakeFetch({ emailOk: true }), now: () => t0 + 30_000 });
  assert.equal(r.outbox.processed, 0);

  const ok = fakeFetch({ emailOk: true });
  r = await handleScheduled(env(db), { fetch: ok, now: () => t0 + 2 * 60_000 });
  assert.deepEqual(r.outbox, { processed: 1, sent: 1, failed: 0 });
  rec = await db.prepare('SELECT * FROM inquiries').first();
  assert.equal(rec.email_status, 'SENT');
  assert.equal(rec.email_next_attempt_at, null);
  assert.equal(ok.emailCalls()[0].init.headers['Idempotency-Key'], `inquiry-${row.id}`, 'retries cannot duplicate emails');
});

test('outbox gives up after MAX_EMAIL_ATTEMPTS but the inquiry is untouched', async () => {
  const db = d1();
  let t = Date.UTC(2026, 10, 26);
  await createInquiry(db, { ...validPayload(), lang: 'en' }, { now: new Date(t) });
  for (let i = 0; i < MAX_EMAIL_ATTEMPTS + 2; i++) {
    await handleScheduled(env(db), { fetch: fakeFetch({ emailOk: false }), now: () => t });
    t += 24 * 3600_000;
  }
  const rec = await db.prepare('SELECT * FROM inquiries').first();
  assert.equal(rec.email_attempts, MAX_EMAIL_ATTEMPTS);
  assert.equal(rec.email_next_attempt_at, null);
  assert.equal(rec.status, 'NEW');
  assert.equal(rec.name, 'Asha Patil');
});

test('scheduled handler does nothing to email when the provider is not configured', async () => {
  const db = d1();
  await createInquiry(db, { ...validPayload(), lang: 'mr' });
  const f = fakeFetch();
  const r = await handleScheduled(env(db, { RESEND_API_KEY: '' }), { fetch: f });
  assert.equal(r.outbox.skipped, 'not_configured');
  assert.equal(f.emailCalls().length, 0);
});

test('optional retention purge removes only archived records older than the period', async () => {
  const db = d1();
  const now = Date.UTC(2026, 10, 26);
  const old = await createInquiry(db, { ...validPayload(), lang: 'en' });
  const recent = await createInquiry(db, { ...validPayload(), lang: 'en' });
  const active = await createInquiry(db, { ...validPayload(), lang: 'en' });
  await updateInquiry(db, old.id, { archived: true }, new Date(now - 400 * 86_400_000));
  await updateInquiry(db, recent.id, { archived: true }, new Date(now - 10 * 86_400_000));
  assert.equal((await handleScheduled(env(db, { RESEND_API_KEY: '' }), { now: () => now })).purged, 0, 'off by default');
  const r = await handleScheduled(env(db, { RESEND_API_KEY: '', ARCHIVE_RETENTION_DAYS: '365' }), { now: () => now });
  assert.equal(r.purged, 1);
  const left = (await db.prepare('SELECT id FROM inquiries ORDER BY id').all()).results.map((x) => x.id).sort();
  assert.deepEqual(left, [recent.id, active.id].sort());
});

test('notification email escapes HTML and contains no unescaped user markup', () => {
  const mail = buildEmail({ id: 'abc', created_at: 'now', name: '<script>x</script>', business: 'B&B', city: '', phone: '1',
    email: '', service: 'other', budget: '', lang: 'mr', message: '<img src=x onerror=alert(1)>' }, env(null, { ADMIN_URL: 'https://admin.example/' }));
  assert.equal(mail.html.includes('<script>'), false);
  assert.equal(mail.html.includes('<img'), false);
  assert.ok(mail.html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.deepEqual(mail.to, ['a@example.com', 'b@example.com']);
  assert.ok(mail.text.includes('https://admin.example/#/inquiry/abc'));
});

test('schema: constraints reject bad status/lang; dashboard queries use indexes, not full scans', async () => {
  const db = d1();
  assert.throws(() => db.raw.exec(`INSERT INTO inquiries (id, created_at, updated_at, name, business, phone, service, message, lang, consent_at, status)
    VALUES ('x','t','t','n','b','p','s','m','mr','t','DONE')`), /CHECK/);
  assert.throws(() => db.raw.exec(`INSERT INTO inquiries (id, created_at, updated_at, name, business, phone, service, message, lang, consent_at)
    VALUES ('y','t','t','n','b','p','s','m','fr','t')`), /CHECK/);

  const plan = (sql) => db.raw.prepare(`EXPLAIN QUERY PLAN ${sql}`).all().map((r) => r.detail).join(' | ');
  const queries = {
    'status filter': `SELECT id FROM inquiries WHERE archived_at IS NULL AND status = 'NEW' ORDER BY created_at DESC LIMIT 26`,
    'no filter': `SELECT id FROM inquiries WHERE archived_at IS NULL ORDER BY created_at DESC LIMIT 26`,
    'outbox due': `SELECT id FROM inquiries WHERE email_status IN ('PENDING','FAILED') AND email_next_attempt_at IS NOT NULL AND email_next_attempt_at <= '2026' ORDER BY email_next_attempt_at LIMIT 20`,
    'detail': `SELECT * FROM inquiries WHERE id = 'x'`
  };
  for (const [name, sql] of Object.entries(queries)) {
    const p = plan(sql);
    assert.ok(/USING (COVERING )?INDEX|PRIMARY KEY/.test(p), `${name}: ${p}`);
    assert.equal(/SCAN inquiries(?! USING)/.test(p), false, `${name} must not full-scan: ${p}`);
  }
});
