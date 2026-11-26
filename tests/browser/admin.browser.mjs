/**
 * Browser test for the admin dashboard (Playwright + Chrome).
 * Starts its own fresh preview server (scripts/admin-preview.mjs, demo data) on port 8790.
 * Run:  node tests/browser/admin.browser.mjs   (CHROME_PATH=... to use an installed Chrome)
 * Screenshots go to test-results/ (git-ignored).
 */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';

const PORT = 8790;
const server = spawn(process.execPath, ['--no-warnings', 'scripts/admin-preview.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok, fail) => {
  server.stdout.on('data', (d) => { if (String(d).includes('Admin preview')) ok(); });
  server.on('exit', (c) => fail(new Error(`preview exited ${c}`)));
});

const BASE = `http://localhost:${PORT}/admin/`;
mkdirSync('test-results', { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
process.on('exit', () => server.kill());
const results = [];
// Submit the filter form and wait for the list API response (avoids racing the previous render).
const applyFilters = (pg) => Promise.all([
  pg.waitForResponse((r) => r.url().includes('/api/admin/inquiries?') && r.request().method() === 'GET'),
  pg.click('#filters button[type=submit]')
]).then(() => pg.waitForTimeout(50));
const check = async (name, fn) => {
  try { await fn(); results.push(['ok', name]); } catch (e) { results.push(['FAIL', name, e.message]); }
};

const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(e.message));

await page.goto(BASE);
await page.waitForSelector('#rows tr td a');

await check('overview counts load', async () => {
  assert.equal(await page.textContent('[data-stat="total"]'), '5');
  assert.equal(await page.textContent('[data-stat="NEW"]'), '2');
  assert.match(await page.textContent('#email-warning'), /not configured|failed/);
  assert.equal(await page.textContent('#who'), 'demo-admin@example.com');
});

await check('list shows newest first, Devanagari renders as text', async () => {
  const names = await page.$$eval('#rows tr td:nth-child(2) a', (as) => as.map((a) => a.textContent));
  assert.equal(names.length, 5);
  assert.equal(names[0], 'Demo Person E');
  assert.ok(names.includes('डेमो व्यक्ती क'));
});
await page.screenshot({ path: 'test-results/admin-list-desktop.png', fullPage: true });

await check('search filter', async () => {
  await page.fill('input[name=q]', 'Café');
  await applyFilters(page);
  assert.equal(await page.locator('#rows tr td a').count(), 1);
  assert.equal(await page.textContent('#rows tr td a'), 'Demo Person B');
  assert.match(await page.getAttribute('#export', 'href'), /q=Caf/);
});

await check('status filter', async () => {
  await page.fill('input[name=q]', '');
  await page.selectOption('#filters select[name=status]', 'CLOSED');
  await applyFilters(page);
  assert.equal(await page.locator('#rows tr td a').count(), 1);
  assert.equal(await page.textContent('#rows tr td a'), 'Demo Person D');
  await page.selectOption('#filters select[name=status]', '');
  await applyFilters(page);
  assert.equal(await page.locator('#rows tr td a').count(), 5);
});

await check('detail: update status and notes, persisted after reload', async () => {
  await page.locator('#rows a', { hasText: 'Demo Person A' }).click();
  await page.waitForSelector('#detail-view[aria-busy="false"]');
  assert.match(await page.textContent('#message'), /demo enquiry 1/);
  await page.selectOption('#edit select[name=status]', 'CONTACTED');
  await page.fill('#edit textarea', 'Called, will send a quote. <b>not html</b>');
  await page.click('#edit button[type=submit]');
  await page.waitForFunction(() => document.querySelector('#saved').textContent === 'Saved.');
  await page.reload();
  await page.waitForSelector('#detail-view[aria-busy="false"]');
  assert.equal(await page.inputValue('#edit select[name=status]'), 'CONTACTED');
  assert.equal(await page.inputValue('#edit textarea'), 'Called, will send a quote. <b>not html</b>');
});
await page.screenshot({ path: 'test-results/admin-detail-desktop.png', fullPage: true });

await check('retry email button for failed notification', async () => {
  assert.equal(await page.isVisible('#retry'), true);
  await Promise.all([page.waitForResponse((r) => r.url().endsWith('/retry-email')), page.click('#retry')]);
  await page.waitForFunction(() => /queued/.test(document.querySelector('#saved').textContent));
  assert.equal(await page.isVisible('#retry'), false, 'after re-queue the notification is PENDING again');
});

await check('archive → delete permanently (with confirmation)', async () => {
  await page.waitForSelector('#archive');
  assert.equal(await page.isVisible('#delete'), false, 'delete hidden until archived');
  await page.click('#archive');
  await page.waitForFunction(() => document.querySelector('#archive').textContent === 'Restore from archive');
  page.once('dialog', (d) => d.accept());
  await page.click('#delete');
  await page.waitForFunction(() => location.hash === '#/');
  await page.waitForFunction(() => document.querySelectorAll('#rows tr td a').length === 4);
  assert.equal(await page.textContent('[data-stat="total"]'), '4');
});

await check('CSV export downloads a CSV', async () => {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#export')]);
  assert.match(dl.suggestedFilename(), /^inbrowntown-inquiries-\d{4}-\d{2}-\d{2}\.csv$/);
});

await check('keyboard: skip link and visible focus', async () => {
  await page.goto(BASE);
  await page.waitForSelector('#rows tr td a');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.className), 'skip-link');
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  assert.notEqual(outline, 'none');
});

await check('no console errors / CSP violations', async () => {
  assert.deepEqual(problems, []);
});

const mobile = await browser.newPage({ viewport: { width: 375, height: 800 }, deviceScaleFactor: 2 });
await mobile.goto(BASE);
await mobile.waitForSelector('#rows tr td a');
await check('mobile: no horizontal overflow, rows become cards', async () => {
  const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 0, `overflow ${overflow}px`);
  assert.equal(await mobile.evaluate(() => getComputedStyle(document.querySelector('#rows tr')).display), 'block');
});
await mobile.screenshot({ path: 'test-results/admin-list-mobile.png', fullPage: true });

await browser.close();
server.kill();
for (const r of results) console.log(r.join(' — '));
const failed = results.filter((r) => r[0] === 'FAIL').length;
console.log(`\n${results.length - failed}/${results.length} browser checks passed`);
process.exit(failed ? 1 : 0);
