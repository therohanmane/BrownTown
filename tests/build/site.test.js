/**
 * Tests on the production build (dist/). Run after `npm run build`
 * (`npm run check` does both). A second build with PUBLIC_SITE_URL set checks
 * canonical/hreflang/sitemap output.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { LANGS, PAGES, NAV, pathFor } from '../../src/i18n/routes.js';
import { DICT } from '../../src/i18n/dictionary.js';
import { VIDEOS } from '../../src/data/videos.js';
import { SERVICE_VALUES } from '../../worker/src/validation.js';
import { inlineScriptHashes } from '../../integrations/pages-output.mjs';

const DIST = 'dist';
const fileOf = (dist, urlPath) => join(dist, urlPath, 'index.html');
const html = (urlPath, dist = DIST) => readFileSync(fileOf(dist, urlPath), 'utf8');
const all = (s, re) => [...s.matchAll(re)];
const attr = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const PAGE_IDS = Object.keys(PAGES);

if (!existsSync(join(DIST, 'mr', 'index.html'))) throw new Error('dist/ not found — run `npm run build` first');

test('every page type exists in every language, with the right lang attribute', () => {
  for (const lang of LANGS) for (const p of PAGE_IDS) {
    const h = html(pathFor(lang, p));
    assert.match(h, new RegExp(`<html lang="${lang}"`), `${lang}/${p}`);
  }
  assert.ok(existsSync(join(DIST, 'index.html')) && existsSync(join(DIST, '404.html')));
});

test('one <h1> per page; localized, distinct titles and descriptions', () => {
  for (const p of PAGE_IDS) {
    const titles = new Set();
    for (const lang of LANGS) {
      const h = html(pathFor(lang, p));
      assert.equal(all(h, /<h1\b/g).length, 1, `${lang}/${p} h1 count`);
      const title = decode(h.match(/<title>([^<]*)<\/title>/)[1]);
      const desc = decode(h.match(/<meta name="description" content="([^"]*)"/)[1]);
      assert.equal(title, DICT[lang][p === 'home' ? 'meta_home_title' : `meta_${p}_title`]);
      assert.equal(desc, DICT[lang][p === 'home' ? 'meta_home_desc' : `meta_${p}_desc`]);
      titles.add(title);
    }
    // Marathi and Hindi may share words (e.g. "गोपनीयता सूचना"); English must differ.
    assert.ok(titles.size >= 2, `${p}: titles must be localized`);
  }
});

test('navigation marks the current page; language links point to the same page', () => {
  for (const lang of LANGS) for (const [id] of NAV) {
    const h = html(pathFor(lang, id));
    const current = all(h, /<a href="([^"]+)" aria-current="page"/g).map((m) => m[1]);
    assert.ok(current.length >= 1 && current.every((href) => href === pathFor(lang, id)), `${lang}/${id}: ${current}`);
    const langLinks = all(h, /<a class="lang-btn"[^>]*>/g).map((m) => [attr(m[0], 'data-lang'), attr(m[0], 'href')]);
    assert.deepEqual(langLinks, LANGS.map((l) => [l, pathFor(l, id)]));
  }
});

test('no untranslated keys or placeholders leak into the pages', () => {
  for (const lang of LANGS) for (const p of PAGE_IDS) {
    const text = html(pathFor(lang, p)).replace(/<script[\s\S]*?<\/script>/g, '');
    assert.doesNotMatch(text, />\s*(meta|nav|err|cat|svc|budget|sendFail)_[A-Za-z_]+\s*</, `${lang}/${p}`);
    assert.doesNotMatch(text, /\{(name|year|count|title|shown|total|ref)\}/, `${lang}/${p}`);
  }
});

test('CSP allows exactly the inline scripts the pages contain; no inline styles', () => {
  const headers = readFileSync(join(DIST, '_headers'), 'utf8');
  const csp = headers.match(/Content-Security-Policy: (.*)/)[1];
  assert.match(csp, /script-src 'self'/);
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
  assert.match(csp, /frame-ancestors 'none'/);
  const pages = [...LANGS.flatMap((l) => PAGE_IDS.map((p) => html(pathFor(l, p)))), readFileSync(join(DIST, 'index.html'), 'utf8'), readFileSync(join(DIST, '404.html'), 'utf8')];
  for (const h of pages) {
    for (const hash of inlineScriptHashes(h)) assert.ok(csp.includes(hash), `hash ${hash} missing from CSP`);
    assert.doesNotMatch(h, /\sstyle="/, 'inline style attribute would be blocked by the CSP');
  }
});

test('_headers stays within Cloudflare Pages limits (100 rules, 2,000 chars per header)', () => {
  const lines = readFileSync(join(DIST, '_headers'), 'utf8').split('\n');
  assert.ok(lines.filter((l) => l && !/^\s/.test(l)).length <= 100);
  for (const l of lines.filter((l) => /^\s/.test(l))) assert.ok(l.trim().length <= 2000, `header too long (${l.trim().length}): ${l.trim().slice(0, 40)}…`);
});

test('no third-party scripts, styles or fonts; YouTube only via thumbnails and links', () => {
  for (const lang of LANGS) for (const p of PAGE_IDS) {
    const h = html(pathFor(lang, p));
    for (const [tag] of all(h, /<(script|link)\b[^>]*>/g)) {
      const url = attr(tag, 'src') || (/rel="(stylesheet|preload|modulepreload)"/.test(tag) ? attr(tag, 'href') : null);
      if (url) assert.ok(url.startsWith('/'), `${lang}/${p}: external ${url}`);
    }
    for (const [, src] of all(h, /<img[^>]*\ssrc="([^"]+)"/g)) assert.ok(src.startsWith('/') || src.startsWith('https://i.ytimg.com/'), src);
    assert.doesNotMatch(h, /<iframe/, 'players must load only on click');
  }
});

test('newsroom lists the full verified catalogue in every language', () => {
  for (const lang of LANGS) {
    const h = html(pathFor(lang, 'media'));
    const ids = all(h, /<li data-category="[^"]+"[\s\S]*?data-play="([A-Za-z0-9_-]{11})"/g).map((m) => m[1]);
    assert.deepEqual(ids.sort(), VIDEOS.map((v) => v.youtubeId).sort());
  }
});

test('contact form: services match the API, honeypot and consent present, 1.x endpoint gone', () => {
  for (const lang of LANGS) {
    const h = html(pathFor(lang, 'contact'));
    const opts = all(h.match(/<select id="f-service"[\s\S]*?<\/select>/)[0], /<option value="([^"]*)"/g).map((m) => m[1]);
    assert.deepEqual(opts, ['', ...SERVICE_VALUES]);
    assert.match(h, /name="website"[^>]*tabindex="-1"/);
    assert.match(h, /id="f-consent"[^>]*required/);
    assert.match(h, new RegExp(`href="${pathFor(lang, 'privacy')}"`));
  }
  const js = all(html(pathFor('mr', 'contact')), /<script type="module" src="([^"]+)"/g).map((m) => readFileSync(join(DIST, m[1]), 'utf8')).join('\n');
  assert.match(js, /\/api\/inquiries/);
  assert.doesNotMatch(js, /\/api\/enquiry\b/);
});

test('without PUBLIC_SITE_URL: no canonical, hreflang or sitemap (domain not confirmed)', () => {
  const h = html('/mr/');
  assert.doesNotMatch(h, /rel="canonical"|rel="alternate" hreflang=|og:url/);
  assert.equal(existsSync(join(DIST, 'sitemap.xml')), false);
  const robots = readFileSync(join(DIST, 'robots.txt'), 'utf8');
  assert.match(robots, /Disallow: \/api\//);
  assert.doesNotMatch(robots, /Sitemap:/);
});

test('with PUBLIC_SITE_URL: canonical, hreflang (+x-default), og:url and sitemap are correct', { timeout: 180_000 }, () => {
  const out = mkdtempSync(join(tmpdir(), 'inb-site-'));
  const SITE = 'https://www.example.test';
  try {
    execFileSync(process.execPath, ['node_modules/astro/bin/astro.mjs', 'build', '--outDir', out], {
      env: { ...process.env, PUBLIC_SITE_URL: SITE + '/' }, stdio: 'pipe'
    });
    for (const lang of LANGS) for (const p of PAGE_IDS) {
      const h = html(pathFor(lang, p), out);
      assert.match(h, new RegExp(`<link rel="canonical" href="${SITE}${pathFor(lang, p)}">`), `${lang}/${p}`);
      assert.match(h, new RegExp(`<meta property="og:url" content="${SITE}${pathFor(lang, p)}">`));
      const alts = all(h, /<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g).map((m) => [m[1], m[2]]);
      assert.deepEqual(alts, [...LANGS.map((l) => [l, SITE + pathFor(l, p)]), ['x-default', SITE + pathFor('mr', p)]]);
    }
    assert.match(html('/mr/', out), /"url":"https:\/\/www\.example\.test\/"/);
    assert.doesNotMatch(readFileSync(join(out, '404.html'), 'utf8'), /rel="canonical"/);
    const sitemap = readFileSync(join(out, 'sitemap.xml'), 'utf8');
    assert.equal(all(sitemap, /<loc>/g).length, LANGS.length * PAGE_IDS.length);
    assert.match(readFileSync(join(out, 'robots.txt'), 'utf8'), new RegExp(`Sitemap: ${SITE}/sitemap.xml`));
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
