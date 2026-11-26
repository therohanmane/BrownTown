/**
 * Local preview of the production build (dist/) that behaves like Cloudflare
 * Pages: applies dist/_headers (CSP minus upgrade-insecure-requests), the
 * dist/_redirects rules, trailing-slash redirects and the 404 page.
 *
 *   npm run build && npm run preview            → http://localhost:4321
 *   API_ORIGIN=http://localhost:8787 npm run preview
 *       forwards /api/* to a running `wrangler dev` Worker (same-origin, like
 *       the Pages Function proxy in production).
 *
 * For a full Cloudflare emulation use `npx wrangler pages dev dist` (docs/DEPLOYMENT.md).
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = resolve(import.meta.dirname, '../dist');
const PORT = Number(process.env.PORT || 4321);
const API_ORIGIN = process.env.API_ORIGIN || '';
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml'
};

function parseHeaders(text) {
  const rules = [];
  let cur;
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    if (!/^\s/.test(line)) rules.push((cur = { path: line.trim(), headers: {} }));
    else if (cur) {
      const i = line.indexOf(':');
      cur.headers[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  return rules;
}
const matches = (pattern, path) => new RegExp('^' + pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$').test(path);

const headerRules = parseHeaders(await readFile(join(DIST, '_headers'), 'utf8').catch(() => ''));
const redirects = (await readFile(join(DIST, '_redirects'), 'utf8').catch(() => ''))
  .split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => l.split(/\s+/));

function headersFor(path) {
  const out = {};
  for (const r of headerRules) if (matches(r.path, path)) Object.assign(out, r.headers);
  if (out['Content-Security-Policy']) out['Content-Security-Policy'] = out['Content-Security-Policy'].replace(/;\s*upgrade-insecure-requests/, '');
  delete out['Strict-Transport-Security'];
  return out;
}

async function fileFor(path) {
  const safe = normalize(decodeURIComponent(path)).replace(/^(\.\.[/\\])+/, '');
  const p = join(DIST, safe);
  if (!p.startsWith(DIST)) return null;
  try {
    const s = await stat(p);
    if (s.isFile()) return p;
    if (s.isDirectory()) {
      const idx = join(p, 'index.html');
      if ((await stat(idx).catch(() => null))?.isFile()) return idx;
    }
  } catch { /* not found */ }
  return null;
}

async function proxy(req, res) {
  const body = await new Promise((ok) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => ok(Buffer.concat(c))); });
  const r = await fetch(API_ORIGIN + req.url, {
    method: req.method,
    headers: { ...req.headers, 'cf-connecting-ip': req.socket.remoteAddress || '127.0.0.1' },
    body: ['GET', 'HEAD'].includes(req.method) ? undefined : body
  }).catch(() => null);
  if (!r) { res.writeHead(502, { 'Content-Type': 'application/json' }); return res.end('{"ok":false,"error":"api_unreachable"}'); }
  res.writeHead(r.status, Object.fromEntries([...r.headers].filter(([k]) => !['content-encoding', 'content-length', 'transfer-encoding'].includes(k))));
  res.end(Buffer.from(await r.arrayBuffer()));
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const path = url.pathname;
  if (path.startsWith('/api/')) {
    if (API_ORIGIN) return proxy(req, res);
    res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end('{"ok":false,"error":"not_configured"}');
  }
  const rd = redirects.find(([from]) => from === path);
  if (rd) { res.writeHead(Number(rd[2] || 302), { Location: rd[1] }); return res.end(); }

  let file = await fileFor(path);
  if (file && !path.endsWith('/') && file.endsWith('index.html') && !path.endsWith('.html')) {
    res.writeHead(308, { Location: path + '/' + url.search });
    return res.end();
  }
  let status = 200;
  if (!file) { file = join(DIST, '404.html'); status = 404; }
  let data = await readFile(file);
  const type = TYPES[extname(file)] || 'application/octet-stream';
  const extra = {};
  // Cloudflare compresses text responses; do the same so local measurements are comparable.
  if (/text|javascript|json|xml|svg/.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    data = gzipSync(data);
    extra['Content-Encoding'] = 'gzip';
    extra.Vary = 'Accept-Encoding';
  }
  res.writeHead(status, { 'Content-Type': type, ...extra, ...headersFor(path) });
  res.end(req.method === 'HEAD' ? undefined : data);
}).listen(PORT, () => console.log(`Preview: http://localhost:${PORT}/  (dist/, Cloudflare Pages rules${API_ORIGIN ? `, /api → ${API_ORIGIN}` : ''})`));
