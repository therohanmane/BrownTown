/**
 * INBrownTown enquiry dashboard (admin UI).
 *
 * Security model: this page holds no secrets and no tokens. Cloudflare Access
 * signs the admin in (HttpOnly cookie managed by Cloudflare) and every API call
 * is re-verified by the Worker. Nothing is stored in localStorage.
 * All text from enquiries is inserted with textContent — never innerHTML.
 */
const API = '/api/admin';
const HEADERS = { 'X-Requested-With': 'inbrowntown-admin' };
const STATUS_LABEL = { NEW: 'New', CONTACTED: 'Contacted', IN_PROGRESS: 'In progress', CLOSED: 'Closed' };
const EMAIL_LABEL = { PENDING: 'Queued', SENT: 'Sent', FAILED: 'Failed — will retry', SKIPPED: 'Not sent' };

const $ = (sel) => document.querySelector(sel);
const fmt = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
const when = (iso) => (iso ? fmt.format(new Date(iso)) : '—');

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v);
  }
  for (const c of children) node.append(c instanceof Node ? c : document.createTextNode(String(c ?? '')));
  return node;
}

function notice(text, kind = 'error') {
  const n = $('#notice');
  n.textContent = text;
  n.className = `notice${kind === 'ok' ? ' notice-ok' : ''}`;
  n.hidden = !text;
}

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(API + path, {
    method,
    credentials: 'same-origin',
    headers: body ? { ...HEADERS, 'Content-Type': 'application/json' } : HEADERS,
    body: body ? JSON.stringify(body) : undefined
  });
  if (res.status === 401 || res.status === 403) {
    notice('Your session has expired or you are not authorised. Reload the page to sign in again.');
    throw new Error('auth');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { status: res.status, code: data.error });
  return data;
}

/* ---------------- Overview ---------------- */

async function loadStats() {
  const { counts, emailConfigured } = await api('/stats');
  document.querySelectorAll('[data-stat]').forEach((n) => { n.textContent = counts[n.dataset.stat] ?? 0; });
  const warn = $('#email-warning');
  if (!emailConfigured) {
    warn.textContent = 'Email notifications are not configured. Enquiries are still saved here — check this page regularly.';
    warn.hidden = false;
  } else if (counts.emailFailed) {
    warn.textContent = `${counts.emailFailed} notification email(s) failed. The enquiries are safe; open them to retry.`;
    warn.hidden = false;
  } else warn.hidden = true;
}

/* ---------------- List ---------------- */

let nextCursor = null;

function filterQuery(extra = {}) {
  const fd = new FormData($('#filters'));
  const p = new URLSearchParams();
  for (const [k, v] of fd) if (v) p.set(k, v);
  for (const [k, v] of Object.entries(extra)) if (v) p.set(k, v);
  return p;
}

function statusBadge(s) {
  return el('span', { class: `badge badge-${s.toLowerCase()}`, text: STATUS_LABEL[s] || s });
}

function rowFor(item) {
  const link = el('a', { href: `#/inquiry/${item.id}`, text: item.name });
  // Each cell holds ONE wrapper so the phone "card" layout (label | value) stays aligned.
  const cell = (label, ...content) => el('td', { 'data-label': label }, el('div', { class: 'cell' }, ...content));
  return el('tr', {},
    cell('Received', when(item.created_at)),
    cell('Name', link, el('small', { text: [item.business, item.city].filter(Boolean).join(' · ') })),
    cell('Contact', item.phone, item.email ? el('small', { text: item.email }) : ''),
    cell('Service', item.service.replaceAll('_', ' ')),
    cell('Status', el('span', {}, statusBadge(item.status)),
      item.email_status === 'FAILED' ? el('small', { class: 'warn', text: 'Email failed' }) : '',
      item.archived_at ? el('small', { text: 'Archived' }) : '')
  );
}

async function loadList({ append = false } = {}) {
  const tbody = $('#rows');
  const params = filterQuery({ cursor: append ? nextCursor : '' });
  $('#export').href = `${API}/inquiries/export.csv?${filterQuery()}`;
  try {
    const { items, nextCursor: nc } = await api(`/inquiries?${params}`);
    if (!append) tbody.replaceChildren();
    for (const item of items) tbody.append(rowFor(item));
    if (!tbody.children.length) tbody.append(el('tr', {}, el('td', { colspan: '5', class: 'empty', text: 'No enquiries match these filters.' })));
    nextCursor = nc;
    $('#more').hidden = !nc;
  } catch (e) {
    if (e.message !== 'auth') notice('Could not load enquiries. Please try again.');
  }
}

/* ---------------- Detail ---------------- */

let current = null;

function renderDetail(inq) {
  current = inq;
  $('#detail-title').textContent = `${inq.name} — ${inq.business}`;
  const facts = [
    ['Reference', inq.id.slice(0, 8).toUpperCase()], ['Received', when(inq.created_at)], ['Phone', inq.phone],
    ['Email', inq.email || '—'], ['City', inq.city || '—'], ['Service', inq.service.replaceAll('_', ' ')],
    ['Budget', inq.budget ? inq.budget.replaceAll('_', ' ') : '—'], ['Language', { mr: 'Marathi', hi: 'Hindi', en: 'English' }[inq.lang]],
    ['Email notification', `${EMAIL_LABEL[inq.email_status] || inq.email_status}${inq.email_attempts ? ` (${inq.email_attempts} attempt(s))` : ''}`],
    ['Last updated', when(inq.updated_at)], ['Archived', inq.archived_at ? when(inq.archived_at) : 'No']
  ];
  $('#facts').replaceChildren(...facts.flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })]));
  const phoneLink = $('#facts').querySelectorAll('dd')[2];
  phoneLink.replaceChildren(el('a', { href: `tel:${inq.phone.replace(/[^\d+]/g, '')}`, text: inq.phone }));
  $('#message').textContent = inq.message;
  const form = $('#edit');
  form.status.value = inq.status;
  form.notes.value = inq.notes || '';
  $('#saved').textContent = '';
  $('#archive').textContent = inq.archived_at ? 'Restore from archive' : 'Archive';
  $('#delete').hidden = !inq.archived_at;
  // Retry is offered for any failed notification (the API only accepts FAILED).
  $('#retry').hidden = inq.email_status !== 'FAILED';
}

function setDetailBusy(busy) {
  // While a record loads, nothing from the previously opened record may be edited.
  document.querySelectorAll('#edit select, #edit textarea, #edit button, .danger button').forEach((b) => { b.disabled = busy; });
  $('#detail-view').setAttribute('aria-busy', String(busy));
}

async function openDetail(id) {
  current = null;
  setDetailBusy(true);
  $('#detail-title').textContent = 'Loading…';
  $('#facts').replaceChildren();
  $('#message').textContent = '';
  $('#list-view').hidden = true;
  $('#detail-view').hidden = false;
  try {
    const { inquiry } = await api(`/inquiries/${encodeURIComponent(id)}`);
    renderDetail(inquiry);
    setDetailBusy(false);
    $('#detail-title').focus?.();
  } catch (e) {
    if (e.message !== 'auth') notice(e.status === 404 ? 'That enquiry no longer exists.' : 'Could not load the enquiry.');
  }
}

async function patch(body, message) {
  if (!current) return;
  setDetailBusy(true);
  try {
    const { inquiry } = await api(`/inquiries/${current.id}`, { method: 'PATCH', body });
    renderDetail(inquiry);
    $('#saved').textContent = message;
    loadStats();
  } catch (e) {
    if (e.message !== 'auth') notice('Could not save. Please try again.');
  } finally {
    setDetailBusy(false);
  }
}

/* ---------------- Routing & events ---------------- */

function route() {
  notice('');
  const m = location.hash.match(/^#\/inquiry\/([0-9a-f-]{36})$/i);
  if (m) return openDetail(m[1]);
  $('#detail-view').hidden = true;
  $('#list-view').hidden = false;
  current = null;
  loadList();
}

$('#filters').addEventListener('submit', (e) => { e.preventDefault(); loadList(); });
$('#more').addEventListener('click', () => loadList({ append: true }));
$('#edit').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  patch({ status: f.status.value, notes: f.notes.value }, 'Saved.');
});
$('#archive').addEventListener('click', () => current && patch({ archived: !current.archived_at }, current.archived_at ? 'Restored.' : 'Archived.'));
$('#retry').addEventListener('click', async () => {
  if (!current) return;
  try {
    await api(`/inquiries/${current.id}/retry-email`, { method: 'POST' });
    await openDetail(current.id);
    $('#saved').textContent = 'Email queued; it will be sent within 15 minutes.';
  } catch (e) {
    if (e.message !== 'auth') notice('This notification is not in a failed state.');
  }
});
$('#delete').addEventListener('click', async () => {
  if (!current) return;
  const ok = window.confirm(`Permanently delete the enquiry from ${current.name}? This cannot be undone.`);
  if (!ok) return;
  try {
    await api(`/inquiries/${current.id}`, { method: 'DELETE' });
    notice('Enquiry permanently deleted.', 'ok');
    location.hash = '#/';
    loadStats();
  } catch (e) {
    if (e.message !== 'auth') notice('Could not delete. Archive it first, then try again.');
  }
});
window.addEventListener('hashchange', route);

(async function init() {
  $('#detail-title').setAttribute('tabindex', '-1');
  try {
    const { email } = await api('/me');
    $('#who').textContent = email;
    await loadStats();
    route();
  } catch (e) {
    if (e.message !== 'auth') notice('The dashboard is unavailable right now. Please try again later.');
  }
})();
