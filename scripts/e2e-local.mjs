/**
 * End-to-end test in the real Cloudflare runtime, entirely local (no account,
 * no cost): Astro build → `wrangler pages dev` (site + Pages Function) →
 * service binding → `wrangler dev` (Worker) → local D1 (SQLite file).
 *
 *   npm run build && npm run e2e          (CHROME_PATH=… to use an installed Chrome)
 *
 * Checks: form submission saved in D1 before the success message, reference
 * shown, admin API not reachable via the public site, Worker admin API fails
 * closed without Access, foreign origins rejected, rate limit (429).
 * Uses a throwaway database in .wrangler/e2e-state (git-ignored).
 */
import { spawn, execFileSync } from 'node:child_process';
import { rmSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

// fileURLToPath (not .pathname) so the path is valid on Windows too (C:\…).
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const STATE = `${ROOT}.wrangler/e2e-state`;
const WRANGLER = `${ROOT}node_modules/wrangler/bin/wrangler.js`;
const SITE = 'http://localhost:8798';
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', NO_D1_WARNING: 'true' };
if (!existsSync(`${ROOT}dist/mr/index.html`)) throw new Error('Run `npm run build` first.');

rmSync(STATE, { recursive: true, force: true });
execFileSync(process.execPath, [WRANGLER, 'd1', 'migrations', 'apply', 'inbrowntown-dev', '--local', '--persist-to', STATE], { cwd: `${ROOT}worker`, env, stdio: 'pipe' });

const procs = [];
const start = (args, cwd) => new Promise((ok, fail) => {
  const p = spawn(process.execPath, [WRANGLER, ...args], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
  procs.push(p);
  let log = '';
  const onData = (d) => { log += d; if (/Ready on/.test(log)) ok(); };
  p.stdout.on('data', onData); p.stderr.on('data', onData);
  p.on('exit', (c) => fail(new Error(`wrangler ${args[0]} exited ${c}\n${log.slice(-2000)}`)));
  setTimeout(() => fail(new Error(`timeout starting wrangler ${args[0]}\n${log.slice(-2000)}`)), 90_000);
});
const stop = () => procs.forEach((p) => p.kill());
process.on('exit', stop);

const results = [];
const check = async (name, fn) => {
  try { await fn(); results.push(['ok', name]); } catch (e) { results.push(['FAIL', name, e.message]); }
};

try {
  await start(['dev', '--port', '8797', '--inspector-port', '9241', '--persist-to', STATE, '--var', `ALLOWED_ORIGINS:${SITE}`, '--var', 'RATE_LIMIT_SALT:e2e', '--show-interactive-dev-session=false'], `${ROOT}worker`);
  await start(['pages', 'dev', 'dist', '--port', '8798', '--inspector-port', '9242', '--show-interactive-dev-session=false'], ROOT);

  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const page = await browser.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/i\.ytimg\.com/.test(m.text()) && problems.push(m.text()));

  await check('health through Pages → service binding → Worker → D1', async () => {
    const r = await fetch(`${SITE}/api/health`);
    assert.equal(r.status, 200);
  });

  let reference = '';
  await check('form: saved in D1, then success with reference (Marathi)', async () => {
    await page.goto(`${SITE}/mr/contact/`);
    await page.fill('#f-name', 'E2E Test Person');
    await page.fill('#f-business', 'E2E Example Shop (test)');
    await page.fill('#f-phone', '+91 90000 00000');
    await page.selectOption('#f-service', 'creative_design');
    await page.fill('#f-message', 'End-to-end test enquiry from the local Wrangler environment. Please ignore.');
    await page.check('#f-consent');
    await page.waitForTimeout(3200); // the API rejects forms submitted < 3 s after load (bot check)
    const [resp] = await Promise.all([page.waitForResponse((r) => r.url().endsWith('/api/inquiries')), page.click('#enquiry-submit')]);
    assert.equal(resp.status(), 201);
    reference = (await resp.json()).reference;
    await page.waitForSelector('#form-success:not([hidden])');
    assert.match(await page.locator('#form-success').innerText(), new RegExp(reference));
    const out = execFileSync(process.execPath, [WRANGLER, 'd1', 'execute', 'inbrowntown-dev', '--local', '--persist-to', STATE, '--json',
      '--command', 'SELECT upper(substr(id,1,8)) AS ref, status, email_status, lang FROM inquiries'], { cwd: `${ROOT}worker`, env, stdio: 'pipe' }).toString();
    const rows = JSON.parse(out.slice(out.indexOf('[')))[0].results;
    assert.deepEqual(rows, [{ ref: reference, status: 'NEW', email_status: 'PENDING', lang: 'mr' }]);
  });

  await check('admin API is not reachable through the public site (404)', async () => {
    for (const p of ['/api/admin/me', '/api/admin/inquiries', '/api/admin/inquiries/export.csv']) assert.equal((await fetch(SITE + p)).status, 404, p);
  });

  await check('Worker admin API fails closed without Cloudflare Access (503, no data)', async () => {
    const r = await fetch('http://localhost:8797/api/admin/inquiries');
    assert.equal(r.status, 503);
    assert.doesNotMatch(await r.text(), /E2E/);
  });

  await check('foreign origin rejected (403); wrong method 405', async () => {
    const r = await fetch(`${SITE}/api/inquiries`, { method: 'POST', headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(r.status, 403);
    assert.equal((await fetch(`${SITE}/api/inquiries`)).status, 405);
  });

  await check('rate limit: repeated submissions from one client get 429', async () => {
    let last = 0;
    for (let i = 0; i < 7; i++) {
      last = (await fetch(`${SITE}/api/inquiries`, { method: 'POST', headers: { Origin: SITE, 'Content-Type': 'application/json' }, body: JSON.stringify({ startedAt: 0 }) })).status;
    }
    assert.equal(last, 429);
  });

  await check('no console errors / CSP violations', async () => assert.deepEqual(problems, []));
  await browser.close();
} finally {
  stop();
}

for (const r of results) console.log(r[0] === 'ok' ? `ok — ${r[1]}` : `FAIL — ${r[1]}: ${r[2]}`);
const failed = results.filter((r) => r[0] !== 'ok').length;
console.log(`\n${results.length - failed}/${results.length} end-to-end checks passed`);
process.exit(failed ? 1 : 0);
