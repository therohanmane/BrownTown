/**
 * Test helpers for the Worker.
 *
 * d1(): a Cloudflare D1-compatible wrapper around Node's built-in SQLite
 * (node:sqlite — same SQLite engine family D1 runs). It applies the real
 * migration files, so tests exercise the actual schema, indexes and SQL.
 * It implements the subset of the D1 API the Worker uses:
 *   prepare(sql).bind(...).first() / .all() / .run(), batch().
 *
 * accessKit(): generates an RSA key pair, serves it as a fake Access JWKS and
 * signs JWTs — so the real verification code is tested end-to-end.
 */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const MIGRATIONS = resolve(import.meta.dirname, '../../worker/migrations');

class Stmt {
  constructor(db, sql, params = []) { this.db = db; this.sql = sql; this.params = params; }
  bind(...params) { return new Stmt(this.db, this.sql, params); }
  // D1 uses ?1 ?2 … ; node:sqlite accepts positional ? only for anonymous, so map ?N → $pN.
  _prep() {
    const sql = this.sql.replace(/\?(\d+)/g, (_, n) => `$p${n}`);
    const named = {};
    this.params.forEach((v, i) => { named[`p${i + 1}`] = v === undefined ? null : v; });
    return { st: this.db.prepare(sql), named };
  }
  async first(col) {
    const { st, named } = this._prep();
    const row = st.get(named);
    if (!row) return null;
    const plain = { ...row };
    return col ? plain[col] : plain;
  }
  async all() {
    const { st, named } = this._prep();
    return { success: true, results: st.all(named).map((r) => ({ ...r })), meta: {} };
  }
  async run() {
    const { st, named } = this._prep();
    if (/\bRETURNING\b/i.test(this.sql)) {
      const results = st.all(named).map((r) => ({ ...r }));
      return { success: true, results, meta: { changes: results.length } };
    }
    const r = st.run(named);
    return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  }
}

export function d1() {
  const raw = new DatabaseSync(':memory:');
  for (const f of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()) {
    raw.exec(readFileSync(resolve(MIGRATIONS, f), 'utf8'));
  }
  return {
    raw,
    prepare: (sql) => new Stmt(raw, sql),
    batch: async (stmts) => Promise.all(stmts.map((s) => s.run())),
    exec: async (sql) => raw.exec(sql)
  };
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');

export async function accessKit({ team = 'paviq.cloudflareaccess.com', aud = 'test-aud-123' } = {}) {
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true, ['sign', 'verify']);
  const pub = await crypto.subtle.exportKey('jwk', pair.publicKey);
  const kid = 'kid-1';
  const jwks = { keys: [{ ...pub, kid, alg: 'RS256', use: 'sig' }] };

  const other = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true, ['sign', 'verify']);

  async function sign(claims = {}, { key = pair.privateKey, header = {} } = {}) {
    const now = Math.floor(Date.now() / 1000);
    const h = { alg: 'RS256', kid, typ: 'JWT', ...header };
    const p = { aud: [aud], iss: `https://${team}`, email: 'owner@example.com', iat: now, nbf: now, exp: now + 3600, ...claims };
    const data = `${b64url(JSON.stringify(h))}.${b64url(JSON.stringify(p))}`;
    const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(data));
    return `${data}.${b64url(sig)}`;
  }

  return { team, aud, jwks, sign, otherKey: other.privateKey };
}

/** fetch stub: serves JWKS, records Resend calls, and can simulate provider failure. */
export function fakeFetch({ jwks, emailOk = true, emailStatus = 500 } = {}) {
  const calls = [];
  const impl = async (url, init = {}) => {
    const u = String(url);
    calls.push({ url: u, init });
    if (u.endsWith('/cdn-cgi/access/certs')) return new Response(JSON.stringify(jwks), { status: 200 });
    if (u === 'https://api.resend.com/emails') {
      if (emailOk === 'throw') throw new TypeError('network down');
      return new Response('{}', { status: emailOk ? 200 : emailStatus });
    }
    return new Response('not mocked', { status: 599 });
  };
  impl.calls = calls;
  impl.emailCalls = () => calls.filter((c) => c.url === 'https://api.resend.com/emails');
  return impl;
}

/** Execution context stub that collects waitUntil promises so tests can await them. */
export function ctx() {
  const pending = [];
  return { waitUntil: (p) => pending.push(p), passThroughOnException() {}, flush: () => Promise.all(pending) };
}

export const validPayload = (over = {}) => ({
  name: 'Asha Patil',
  business: 'Patil Sweets',
  city: 'Pune',
  phone: '+91 98765 43210',
  email: 'asha@example.com',
  service: 'digital_campaign',
  budget: '',
  message: 'We would like a promotional campaign for Diwali sweets.',
  lang: 'mr',
  consent: true,
  website: '',
  startedAt: Date.now() - 60_000,
  ...over
});
