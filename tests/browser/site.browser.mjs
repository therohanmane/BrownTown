/**
 * Browser tests for the public website (Playwright + Chrome + axe-core).
 * Serves the production build with scripts/preview.mjs (Cloudflare Pages
 * rules: CSP, redirects, 404). The enquiry API is mocked per test so every
 * success and failure state can be checked; the real API path is covered by
 * `npm run e2e`.
 *
 *   npm run build && node tests/browser/site.browser.mjs   (CHROME_PATH=… optional)
 * Screenshots: test-results/ (git-ignored).
 */
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { LANGS, PAGES, pathFor } from '../../src/i18n/routes.js';
import { VIDEOS } from '../../src/data/videos.js';

const PORT = 4391;
const BASE = `http://localhost:${PORT}`;
mkdirSync('test-results', { recursive: true });

const server = spawn(process.execPath, ['scripts/preview.mjs'], { env: { ...process.env, PORT: String(PORT), API_ORIGIN: '' }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok, fail) => {
  server.stdout.on('data', (d) => String(d).includes('Preview:') && ok());
  server.on('exit', (c) => fail(new Error(`preview exited ${c} — did you run npm run build?`)));
});
process.on('exit', () => server.kill());

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const results = [];
const check = async (name, fn) => {
  try { await fn(); results.push(['ok', name]); } catch (e) { results.push(['FAIL', name, e.message.split('\n').slice(0, 6).join('\n')]); }
};

/** New page; YouTube thumbnails are blocked (offline-safe) and CSP/console errors collected. */
async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...opts });
  const page = await ctx.newPage();
  page.problems = [];
  page.on('pageerror', (e) => page.problems.push(e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/i\.ytimg\.com|ERR_FAILED|Failed to load resource/.test(t)) return; // blocked thumbnails / 404 page itself
    page.problems.push(t);
  });
  await page.route('https://i.ytimg.com/**', (r) => r.abort());
  return page;
}

/* ---------- Every page in every language: loads, no errors, WCAG 2.1 AA (axe) ---------- */
// axe runs with reduced motion: otherwise it measures blocks mid fade-in (opacity < 1).
await check('21 pages × axe-core WCAG 2.1 A/AA: no violations, no console/CSP errors (light)', async () => {
  const page = await newPage({ reducedMotion: 'reduce' });
  const failures = [];
  for (const lang of LANGS) for (const id of Object.keys(PAGES)) {
    const url = BASE + pathFor(lang, id);
    const res = await page.goto(url);
    assert.equal(res.status(), 200, url);
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    for (const v of axe.violations) failures.push(`${pathFor(lang, id)}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target}`);
  }
  assert.deepEqual(failures, []);
  assert.deepEqual(page.problems, []);
  await page.context().close();
});

await check('dark theme: axe colour contrast passes on home, about, media and contact', async () => {
  const page = await newPage({ colorScheme: 'dark', reducedMotion: 'reduce' });
  const failures = [];
  for (const id of ['home', 'media', 'contact', 'about']) {
    await page.goto(BASE + pathFor('mr', id));
    const axe = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
    for (const v of axe.violations) failures.push(`${id}: ${v.id} ${v.nodes[0]?.target}`);
  }
  assert.deepEqual(failures, []);
  await page.context().close();
});

/* ---------- Navigation, language, theme ---------- */
await check('root / goes to Marathi by default and to the saved language afterwards', async () => {
  const page = await newPage();
  await page.goto(BASE + '/');
  await page.waitForURL(BASE + '/mr/');
  await page.click('.lang-btn[data-lang="hi"]');
  await page.waitForURL(BASE + '/hi/');
  await page.goto(BASE + '/');
  await page.waitForURL(BASE + '/hi/');
  assert.equal(await page.getAttribute('html', 'lang'), 'hi');
  await page.context().close();
});

await check('language switcher keeps the current page', async () => {
  const page = await newPage();
  await page.goto(BASE + '/mr/services/');
  await page.click('.lang-btn[data-lang="en"]');
  await page.waitForURL(BASE + '/en/services/');
  assert.equal(await page.locator('.primary-nav a[aria-current="page"]').innerText(), 'Services');
  await page.context().close();
});

await check('theme toggle switches, persists across pages, updates its label', async () => {
  const page = await newPage();
  await page.goto(BASE + '/en/');
  const before = await page.getAttribute('#theme-btn', 'aria-label');
  await page.click('#theme-btn');
  assert.equal(await page.getAttribute('html', 'data-theme'), 'dark');
  assert.notEqual(await page.getAttribute('#theme-btn', 'aria-label'), before);
  await page.goto(BASE + '/en/about/');
  assert.equal(await page.getAttribute('html', 'data-theme'), 'dark');
  await page.context().close();
});

await check('mobile menu: opens, labels update, Escape closes and returns focus', async () => {
  const page = await newPage({ viewport: { width: 375, height: 800 } });
  await page.goto(BASE + '/mr/');
  assert.equal(await page.isVisible('.primary-nav'), false);
  await page.click('#menu-btn');
  assert.equal(await page.getAttribute('#menu-btn', 'aria-expanded'), 'true');
  assert.ok(await page.isVisible('#mobile-nav a[href="/mr/contact/"]'));
  assert.equal(await page.getAttribute('#menu-btn', 'aria-label'), 'मेनू बंद करा');
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('#mobile-nav'), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'menu-btn');
  await page.screenshot({ path: 'test-results/site-home-375.png', fullPage: false });
  await page.context().close();
});

await check('keyboard: skip link is first and moves focus to main content', async () => {
  const page = await newPage();
  await page.goto(BASE + '/mr/about/');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.className), 'skip-link');
  assert.ok(await page.isVisible('.skip-link'));
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => location.hash), '#main');
  await page.context().close();
});

await check('1.x URLs redirect; unknown URLs get the 404 page', async () => {
  const page = await newPage();
  await page.goto(BASE + '/privacy');
  assert.equal(page.url(), BASE + '/en/privacy/');
  const res = await page.goto(BASE + '/does-not-exist/');
  assert.equal(res.status(), 404);
  assert.match(await page.locator('h1').innerText(), /सापडले नाही/);
  await page.context().close();
});

/* ---------- Newsroom ---------- */
await check('newsroom: filters, search, empty state, show more (focus moves to first new card)', async () => {
  const page = await newPage();
  await page.goto(BASE + '/en/media/');
  const visible = () => page.locator('#video-grid > li:not([hidden])').count();
  assert.equal(await visible(), 12);
  assert.match(await page.locator('#catalogue-count').innerText(), /12 of 30/);
  await page.click('[data-filter="ground_reports"]');
  const ground = VIDEOS.filter((v) => v.category === 'ground_reports').length;
  assert.equal(await visible(), Math.min(12, ground));
  assert.equal(await page.getAttribute('[data-filter="ground_reports"]', 'aria-pressed'), 'true');
  await page.click('[data-filter="all"]');
  await page.fill('#catalogue-search', 'amol kolhe');
  await page.waitForTimeout(250);
  const kolhe = VIDEOS.filter((v) => /amol kolhe/i.test(v.title)).length;
  assert.ok(kolhe > 0);
  assert.equal(await visible(), kolhe);
  await page.fill('#catalogue-search', 'zzzz-no-match');
  await page.waitForTimeout(250);
  assert.equal(await visible(), 0);
  assert.ok(await page.isVisible('#catalogue-empty'));
  await page.fill('#catalogue-search', '');
  await page.waitForTimeout(250);
  await page.click('#show-more');
  assert.equal(await visible(), 24);
  assert.ok(await page.evaluate(() => document.activeElement.classList.contains('story-media')));
  await page.context().close();
});

await check('video modal: privacy-enhanced iframe only on play; Escape closes, stops it, returns focus', async () => {
  const page = await newPage();
  await page.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ body: '<html><body>player</body></html>', contentType: 'text/html' }));
  await page.goto(BASE + '/mr/media/');
  assert.equal(await page.locator('iframe').count(), 0);
  const btn = page.locator('.featured-grid .story-media').first();
  await btn.click();
  assert.ok(await page.isVisible('#video-modal'));
  assert.match(await page.getAttribute('#video-frame iframe', 'src'), /^https:\/\/www\.youtube-nocookie\.com\/embed\/[A-Za-z0-9_-]{11}\?/);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'video-modal-close');
  await page.keyboard.press('Escape');
  // <dialog> fires "close" asynchronously; wait for the handler to remove the player.
  await page.waitForFunction(() => !document.querySelector('iframe'), null, { timeout: 2000 });
  assert.ok(await btn.evaluate((el) => el === document.activeElement));
  assert.deepEqual(page.problems, []);
  await page.context().close();
});

await check('without JavaScript every story is listed and controls are hidden', async () => {
  const page = await newPage({ javaScriptEnabled: false });
  await page.goto(BASE + '/hi/media/');
  assert.equal(await page.locator('#video-grid > li:visible').count(), VIDEOS.length);
  assert.equal(await page.isVisible('#catalogue-search'), false);
  await page.context().close();
});

await check('reduced motion: no reveal animations are applied', async () => {
  const page = await newPage({ reducedMotion: 'reduce' });
  await page.goto(BASE + '/mr/about/');
  await page.mouse.wheel(0, 3000);
  assert.equal(await page.locator('.reveal').count(), 0);
  await page.context().close();
});

/* ---------- Enquiry form states (API mocked) ---------- */
async function fillValid(page) {
  await page.fill('#f-name', 'Test Person');
  await page.fill('#f-business', 'Example Shop');
  await page.fill('#f-phone', '+91 90000 00000');
  await page.selectOption('#f-service', 'creative_design');
  await page.fill('#f-message', 'We would like posters for our new shop opening next month.');
  await page.check('#f-consent');
}
async function formPage(lang, handler) {
  const page = await newPage();
  const calls = [];
  await page.route('**/api/inquiries', async (route) => { calls.push(route.request().postDataJSON()); await handler(route); });
  await page.goto(BASE + pathFor(lang, 'contact'));
  page.calls = calls;
  return page;
}
const reply = (status, body) => (route) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

await check('form: client-side validation — errors linked to fields, focus on first, nothing sent', async () => {
  const page = await formPage('mr', reply(201, { ok: true, reference: 'ABCDEF12' }));
  await page.click('#enquiry-submit');
  assert.equal(page.calls.length, 0);
  assert.equal(await page.getAttribute('#f-name', 'aria-invalid'), 'true');
  assert.ok((await page.getAttribute('#f-name', 'aria-describedby')).includes('f-name-err'));
  assert.notEqual(await page.locator('#f-name-err').innerText(), '');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'f-name');
  await page.fill('#f-phone', 'call me');
  await page.click('#enquiry-submit');
  assert.match(await page.locator('#f-phone-err').innerText(), /मोबाईल/);
  await page.context().close();
});

await check('form: 201 → success with reference, payload complete, honeypot empty', async () => {
  const page = await formPage('en', reply(201, { ok: true, reference: 'ABCDEF12' }));
  await fillValid(page);
  await page.click('#enquiry-submit');
  await page.waitForSelector('#form-success:not([hidden])');
  assert.match(await page.locator('#form-success').innerText(), /ABCDEF12/);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'form-success');
  const body = page.calls[0];
  assert.equal(body.lang, 'en');
  assert.equal(body.website, '');
  assert.equal(body.consent, true);
  assert.ok(Number.isFinite(body.startedAt));
  await page.screenshot({ path: 'test-results/site-form-success.png' });
  await page.context().close();
});

for (const [status, body, re, label] of [
  [500, { ok: false, error: 'storage_failed' }, /could not save/i, '500 storage failure'],
  [429, { ok: false, error: 'rate_limited' }, /too many/i, '429 rate limited'],
  [503, { ok: false, error: 'not_configured' }, /not available/i, '503 not configured']
]) {
  await check(`form: ${label} → clear error, input kept, retry offered`, async () => {
    const page = await formPage('en', reply(status, body));
    await fillValid(page);
    await page.click('#enquiry-submit');
    await page.waitForSelector('#form-alert:not([hidden])');
    assert.match(await page.locator('#form-alert').innerText(), re);
    assert.equal(await page.inputValue('#f-name'), 'Test Person');
    assert.equal(await page.isVisible('#form-success'), false);
    assert.match(await page.locator('#enquiry-submit').innerText(), /try again/i);
    await page.context().close();
  });
}

await check('form: network failure → error, input kept; server field errors shown on fields', async () => {
  const page = await formPage('hi', (route) => route.abort('internetdisconnected'));
  await fillValid(page);
  await page.click('#enquiry-submit');
  await page.waitForSelector('#form-alert:not([hidden])');
  assert.match(await page.locator('#form-alert').innerText(), /इंटरनेट/);
  await page.unroute('**/api/inquiries');
  await page.route('**/api/inquiries', reply(400, { ok: false, error: 'validation', fields: { phone: 'invalid' } }));
  await page.click('#enquiry-submit');
  await page.waitForFunction(() => document.getElementById('f-phone').getAttribute('aria-invalid') === 'true');
  assert.notEqual(await page.locator('#f-phone-err').innerText(), '');
  await page.context().close();
});

await check('responsive: no horizontal overflow at 320 px on any page', async () => {
  const page = await newPage({ viewport: { width: 320, height: 700 } });
  const bad = [];
  for (const lang of LANGS) for (const id of Object.keys(PAGES)) {
    await page.goto(BASE + pathFor(lang, id));
    const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (o > 0) bad.push(`${pathFor(lang, id)} +${o}px`);
  }
  assert.deepEqual(bad, []);
  await page.context().close();
});

await browser.close();
for (const r of results) console.log(r[0] === 'ok' ? `ok — ${r[1]}` : `FAIL — ${r[1]}\n    ${r[2]}`);
const failed = results.filter((r) => r[0] !== 'ok').length;
console.log(`\n${results.length - failed}/${results.length} site browser checks passed`);
process.exit(failed ? 1 : 0);
