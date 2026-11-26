/**
 * Cloudflare Pages Function: forwards the PUBLIC API routes to the inquiry
 * Worker through a service binding (env.API), so the website posts to its own
 * origin (/api/inquiries): no CORS, CSP stays at connect-src 'self', and the
 * Worker's hostname is not exposed in the page.
 *
 * Only these routes are forwarded; the admin API is NOT reachable through the
 * public site — it lives on the Worker's own hostname behind Cloudflare Access.
 * The original request (method, headers incl. Origin and CF-Connecting-IP,
 * body) is passed through unchanged, so the Worker's origin allowlist, rate
 * limiting and validation all still apply.
 *
 * Binding: wrangler.toml → [[services]] binding = "API" (per environment).
 */
const PUBLIC_ROUTES = {
  '/api/inquiries': ['POST', 'OPTIONS'],
  '/api/health': ['GET']
};

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

export async function onRequest({ request, env }) {
  const path = new URL(request.url).pathname.replace(/\/+$/, '');
  const methods = PUBLIC_ROUTES[path];
  if (!methods) return json(404, { ok: false, error: 'not_found' });
  if (!methods.includes(request.method)) return json(405, { ok: false, error: 'method_not_allowed' });
  if (!env.API) return json(503, { ok: false, error: 'not_configured' });
  try {
    return await env.API.fetch(request);
  } catch {
    return json(503, { ok: false, error: 'not_configured' });
  }
}
