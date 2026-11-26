/**
 * Localization completeness: every key exists, non-empty, in Marathi, Hindi
 * and English, and every key the templates and browser scripts use exists.
 * Runs without a build (part of `npm test`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DICT, DRAFT_KEYS } from '../src/i18n/dictionary.js';
import { STRINGS_V2 } from '../src/i18n/strings-v2.js';
import { LANGS, PAGES, NAV } from '../src/i18n/routes.js';
import { CATEGORIES } from '../src/data/videos.js';
import { SERVICE_VALUES, BUDGET_VALUES } from '../worker/src/validation.js';
import { PRIVACY } from '../src/data/privacy.js';

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const files = walk('src').filter((f) => /\.(astro|js)$/.test(f));
const read = (f) => readFileSync(f, 'utf8');

test('every key has non-empty Marathi, Hindi and English text', () => {
  const all = new Set(LANGS.flatMap((l) => Object.keys(DICT[l])));
  const missing = [];
  for (const k of all) for (const l of LANGS) if (typeof DICT[l][k] !== 'string' || !DICT[l][k].trim()) missing.push(`${l}:${k}`);
  assert.deepEqual(missing, []);
});

test('2.0 copy entries define all three languages (hi/en are tracked as drafts)', () => {
  for (const [k, v] of Object.entries(STRINGS_V2)) assert.deepEqual(Object.keys(v).sort(), ['en', 'hi', 'mr'], k);
  assert.ok(DRAFT_KEYS.length > 0);
});

test('placeholders like {name} match across languages', () => {
  const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  for (const k of Object.keys(DICT.mr)) assert.equal(ph(DICT.hi[k]), ph(DICT.mr[k]), `hi:${k}`), assert.equal(ph(DICT.en[k]), ph(DICT.mr[k]), `en:${k}`);
});

test('every literal t("key") used in templates and scripts exists', () => {
  const used = new Set();
  for (const f of files) for (const m of read(f).matchAll(/\bt\(\s*['"]([A-Za-z0-9_]+)['"]/g)) used.add(m[1]);
  const missing = [...used].filter((k) => !(k in DICT.mr));
  assert.deepEqual(missing, []);
  assert.ok(used.size > 80, `expected many keys, found ${used.size}`);
});

test('dynamic keys (categories, services, budgets, steps, page meta, nav) exist', () => {
  const keys = [
    ...CATEGORIES.map((c) => `cat_${c}`),
    ...SERVICE_VALUES.map((s) => `svc_${s}`),
    ...BUDGET_VALUES.map((b) => `budget_${b}`),
    ...[1, 2, 3].flatMap((n) => [`step${n}Title`, `step${n}Body`]),
    ...Object.keys(PAGES).flatMap((p) => (p === 'home' ? ['meta_home_title', 'meta_home_desc'] : [`meta_${p}_title`, `meta_${p}_desc`])),
    ...NAV.map(([, k]) => k),
    ...['required', 'invalid', 'phone_invalid', 'email_invalid', 'tooShort', 'consent'].map((c) => `err_${c}`),
    ...['network', 'rate_limited', 'not_configured', 'generic', 'rejected', 'storage'].map((r) => `sendFail_${r}`)
  ];
  assert.deepEqual(keys.filter((k) => !(k in DICT.mr)), []);
});

test('strings used by browser scripts are shipped to the page that needs them', () => {
  const base = read('src/layouts/Base.astro');
  const contact = read('src/pages/[lang]/contact.astro');
  const media = read('src/pages/[lang]/media.astro');
  const has = (src, k) => src.includes(`'${k}'`);
  for (const f of ['src/scripts/site.js']) for (const [, k] of read(f).matchAll(/\bt\(\s*['"]([A-Za-z0-9_]+)['"]/g)) assert.ok(has(base, k), `${k} missing from BASE_KEYS`);
  for (const [, k] of read('src/scripts/catalogue.js').matchAll(/\bt\(\s*['"]([A-Za-z0-9_]+)['"]/g)) assert.ok(has(media, k) || has(base, k), `${k} missing on media page`);
  const enquiry = read('src/scripts/enquiry.js');
  const enquiryKeys = [...enquiry.matchAll(/\bt\(\s*['"]([A-Za-z0-9_]+)['"]/g)].map((m) => m[1]);
  const dynamic = [...['required', 'invalid', 'phone_invalid', 'email_invalid', 'tooShort', 'consent'].map((c) => `err_${c}`),
    ...['network', 'rate_limited', 'not_configured', 'generic', 'rejected', 'storage'].map((r) => `sendFail_${r}`)];
  for (const k of [...enquiryKeys, ...dynamic]) assert.ok(has(contact, k), `${k} missing from contact FORM_KEYS`);
});

test('privacy notice exists in all three languages with the same sections', () => {
  for (const l of LANGS) {
    assert.ok(PRIVACY[l].title && PRIVACY[l].status);
    assert.equal(PRIVACY[l].sections.length, PRIVACY.mr.sections.length, l);
  }
});
