/**
 * Writes dist/_headers (security headers), robots.txt and — only when
 * PUBLIC_SITE_URL is set — sitemap.xml with hreflang alternates, after every build.
 *
 * Why generated: Astro inlines small scripts (theme pre-paint, page scripts).
 * A strict CSP needs the sha256 hash of each inline script, and those hashes
 * change whenever the code changes. Computing them here keeps the CSP correct
 * without 'unsafe-inline'.
 *
 * The same rules are used by `npm run preview` (scripts/preview.mjs) and by the
 * build tests, so what you test locally is what Cloudflare serves.
 */
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const INLINE_SCRIPT_RE = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi;
const DATA_TYPES = /type\s*=\s*["']?application\/(ld\+)?json/i;

/** sha256 hashes of every executable inline script in an HTML string. */
export function inlineScriptHashes(html) {
  const out = new Set();
  for (const [, attrs, body] of html.matchAll(INLINE_SCRIPT_RE)) {
    if (DATA_TYPES.test(attrs) || !body.trim()) continue;
    out.add(`'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`);
  }
  return out;
}

export function contentSecurityPolicy(hashes = [], { local = false } = {}) {
  const directives = [
    "default-src 'self'",
    `script-src 'self'${hashes.length ? ' ' + [...hashes].sort().join(' ') : ''}`,
    "style-src 'self'",
    "img-src 'self' data: https://i.ytimg.com",
    "font-src 'self'",
    "connect-src 'self'",
    'frame-src https://www.youtube-nocookie.com',
    "media-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests'
  ];
  // upgrade-insecure-requests would rewrite http://localhost to https during local preview.
  return (local ? directives.filter((d) => d !== 'upgrade-insecure-requests') : directives).join('; ');
}

export function headerRules(hashes, opts) {
  return [
    {
      path: '/*',
      headers: {
        'Content-Security-Policy': contentSecurityPolicy(hashes, opts),
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Strict-Transport-Security': 'max-age=31536000'
      }
    },
    { path: '/_astro/*', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' } },
    { path: '/api/*', headers: { 'Cache-Control': 'no-store' } }
  ];
}

export const toHeadersFile = (rules) =>
  rules.map((r) => [r.path, ...Object.entries(r.headers).map(([k, v]) => `  ${k}: ${v}`)].join('\n')).join('\n\n') + '\n';

async function htmlFiles(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await htmlFiles(p)));
    else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

export async function collectHashes(distDir) {
  const all = new Set();
  for (const f of await htmlFiles(distDir)) for (const h of inlineScriptHashes(await readFile(f, 'utf8'))) all.add(h);
  return [...all];
}

/** robots.txt: the API and admin are never indexed. */
export function robotsTxt(site) {
  const lines = ['User-agent: *', 'Allow: /', 'Disallow: /api/', 'Disallow: /admin/'];
  if (site) lines.push('', `Sitemap: ${site}/sitemap.xml`);
  return lines.join('\n') + '\n';
}

/** sitemap.xml with an <xhtml:link hreflang> group for every localized page. */
export function sitemapXml(site, langs, pagePaths, defaultLang) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const urls = [];
  for (const seg of pagePaths) {
    const alts = langs.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${esc(`${site}/${l}/${seg}`)}"/>`);
    alts.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${esc(`${site}/${defaultLang}/${seg}`)}"/>`);
    for (const l of langs) urls.push(`  <url>\n    <loc>${esc(`${site}/${l}/${seg}`)}</loc>\n${alts.join('\n')}\n  </url>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
}

export default function pagesOutput() {
  let site = '';
  return {
    name: 'inb-pages-output',
    hooks: {
      'astro:config:done': ({ config }) => {
        site = config.site ? String(config.site).replace(/\/+$/, '') : '';
      },
      'astro:build:done': async ({ dir, logger }) => {
        const distDir = fileURLToPath(dir);
        const hashes = await collectHashes(distDir);
        await writeFile(join(distDir, '_headers'), toHeadersFile(headerRules(hashes)));
        logger.info(`_headers written (${hashes.length} inline script hash${hashes.length === 1 ? '' : 'es'})`);
        await writeFile(join(distDir, 'robots.txt'), robotsTxt(site));
        if (site) {
          const { LANGS, PAGES, DEFAULT_LANG } = await import('../src/i18n/routes.js');
          await writeFile(join(distDir, 'sitemap.xml'), sitemapXml(site, LANGS, Object.values(PAGES), DEFAULT_LANG));
          logger.info(`sitemap.xml written for ${site}`);
        } else {
          logger.warn('PUBLIC_SITE_URL not set: no sitemap, canonical or hreflang URLs (expected until the domain is confirmed)');
        }
      }
    }
  };
}
