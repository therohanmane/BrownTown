/**
 * Local preview of the admin dashboard — DEVELOPMENT ONLY, never deployed.
 *
 *   node --no-warnings scripts/admin-preview.mjs        → http://localhost:8788/admin/
 *
 * Runs the real Worker code (worker/src/index.js) against an in-memory SQLite
 * database (same schema/migrations as D1) filled with clearly fake demo data.
 * Cloudflare Access is simulated: a throwaway RSA key is generated at start-up
 * and every request gets a locally signed JWT, so the Worker's real
 * verification code still runs. The key exists only in this process' memory.
 *
 * For a full Workers runtime use `npx wrangler dev` instead (docs/TESTING.md).
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, normalize } from 'node:path';
import { handleRequest, handleScheduled } from '../worker/src/index.js';
import { createInquiry, updateInquiry } from '../worker/src/inquiries.js';
import { d1, accessKit } from '../tests/worker/helpers.js';

const PORT = Number(process.env.PORT || 8788);
const ROOT = resolve(import.meta.dirname, '../worker/public');
const ADMIN_CSP = (await readFile(resolve(ROOT, '_headers'), 'utf8')).match(/Content-Security-Policy:\s*(.+)/)[1].trim();
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

const db = d1();
const kit = await accessKit({ team: 'demo.cloudflareaccess.com', aud: 'demo-aud' });
const env = {
  DB: db, ENVIRONMENT: 'development', ACCESS_TEAM_DOMAIN: kit.team, ACCESS_AUD: kit.aud,
  ADMIN_EMAILS: 'demo-admin@example.com', RATE_LIMIT_SALT: 'dev'
};
const fakeFetch = async (url) =>
  String(url).endsWith('/cdn-cgi/access/certs') ? new Response(JSON.stringify(kit.jwks)) : new Response('', { status: 503 });

// Demo data — obviously fictional, never real people.
const demo = [
  ['Demo Person A', 'Demo Sweets (example)', 'Pune', 'digital_campaign', 'mr', 'NEW'],
  ['Demo Person B', 'Example Café', 'Mumbai', 'creative_design', 'en', 'CONTACTED'],
  ['डेमो व्यक्ती क', 'उदाहरण दुकान', 'Nashik', 'business_spotlight', 'mr', 'IN_PROGRESS'],
  ['Demo Person D', 'Sample Events', 'Nagpur', 'media_partnership', 'hi', 'CLOSED'],
  ['Demo Person E', 'Test Store', 'Kolhapur', 'other', 'en', 'NEW']
];
for (const [i, [name, business, city, service, lang, status]] of demo.entries()) {
  const row = await createInquiry(db, {
    name, business, city, service, lang, phone: `+91 90000 0000${i}`, email: i % 2 ? `demo${i}@example.com` : '',
    budget: '', message: `This is demo enquiry ${i + 1}. It exists only in the local preview.\nSecond line of the message.`
  }, { now: new Date(Date.now() - (demo.length - i) * 3_600_000) });
  if (status !== 'NEW') await updateInquiry(db, row.id, { status });
}
// Simulate an email outage so the "email failed" state is visible.
await handleScheduled({ ...env, RESEND_API_KEY: 'x', ENQUIRY_TO_EMAIL: 'x@example.com', ENQUIRY_FROM_EMAIL: 'y@example.com' },
  { fetch: async () => new Response('', { status: 503 }) });

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname.startsWith('/api/')) {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const headers = new Headers(req.headers);
    headers.set('cf-access-jwt-assertion', await kit.sign({ email: 'demo-admin@example.com' }));
    const request = new Request(url, { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined });
    const out = await handleRequest(request, env, { waitUntil() {} }, { fetch: fakeFetch });
    res.writeHead(out.status, Object.fromEntries(out.headers));
    return res.end(Buffer.from(await out.arrayBuffer()));
  }
  if (url.pathname === '/cdn-cgi/access/logout') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('Signed out (preview).'); }
  let p = url.pathname.endsWith('/') ? `${url.pathname}index.html` : url.pathname;
  const file = normalize(resolve(ROOT, `.${p}`));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try {
    const body = await readFile(file);
    // Apply the same CSP the deployed admin gets (worker/public/_headers).
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'content-security-policy': ADMIN_CSP });
    res.end(body);
  } catch {
    res.writeHead(404); res.end('Not found');
  }
}).listen(PORT, () => console.log(`Admin preview (demo data only): http://localhost:${PORT}/admin/`));
