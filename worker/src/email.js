/**
 * Email notifications via Resend — deliberately decoupled from storage.
 *
 * The enquiry is already saved (email_status = PENDING) before anything here
 * runs. Sending is attempted right after the visitor gets their response
 * (ctx.waitUntil) and retried by the scheduled handler with backoff
 * (RETRY_MINUTES in inquiries.js). The inquiry id is sent as Resend's
 * Idempotency-Key, so a retry after an ambiguous failure cannot produce a
 * duplicate email.
 *
 * Config (Worker secrets / vars): RESEND_API_KEY, ENQUIRY_TO_EMAIL, ENQUIRY_FROM_EMAIL.
 */
import { dueNotifications, markEmailSent, markEmailFailed } from './inquiries.js';

export const emailConfigured = (env) => Boolean(env.RESEND_API_KEY && env.ENQUIRY_TO_EMAIL && env.ENQUIRY_FROM_EMAIL);

const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function buildEmail(inq, env) {
  const rows = [
    ['Name', inq.name], ['Business', inq.business], ['City', inq.city || '—'], ['Phone', inq.phone],
    ['Email', inq.email || '—'], ['Service', inq.service], ['Budget', inq.budget || '—'], ['Language', inq.lang],
    ['Received', inq.created_at], ['Reference', inq.id]
  ];
  const adminLink = env.ADMIN_URL ? `${env.ADMIN_URL.replace(/\/+$/, '')}/#/inquiry/${inq.id}` : '';
  return {
    from: env.ENQUIRY_FROM_EMAIL,
    to: env.ENQUIRY_TO_EMAIL.split(',').map((s) => s.trim()).filter(Boolean),
    reply_to: inq.email || undefined,
    subject: `New enquiry: ${inq.business} (${inq.service})`,
    text: [
      'New business enquiry — INBrownTown website', '',
      ...rows.map(([k, v]) => `${k.padEnd(10)} ${v}`), '', 'Message:', inq.message,
      ...(adminLink ? ['', `Open in dashboard: ${adminLink}`] : [])
    ].join('\n'),
    html:
      `<h2>New business enquiry</h2><table>${rows
        .map(([k, v]) => `<tr><th align="left" style="padding:4px 12px 4px 0">${k}</th><td>${escapeHtml(v)}</td></tr>`)
        .join('')}</table><h3>Message</h3><p style="white-space:pre-wrap">${escapeHtml(inq.message)}</p>` +
      (adminLink ? `<p><a href="${escapeHtml(adminLink)}">Open in dashboard</a></p>` : '')
  };
}

/** Sends one notification. Resolves on success; throws Error(shortReason) on failure. */
export async function sendNotification(inq, env, fetchImpl = fetch) {
  let res;
  try {
    res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `inquiry-${inq.id}`
      },
      body: JSON.stringify(buildEmail(inq, env)),
      signal: AbortSignal.timeout(8000)
    });
  } catch (e) {
    throw new Error(e?.name === 'TimeoutError' ? 'timeout' : 'network_error');
  }
  if (!res.ok) throw new Error(`provider_${res.status}`);
}

/** Attempts one queued notification and records the outcome. Never throws. */
export async function attemptNotification(db, inq, env, fetchImpl = fetch, now = new Date()) {
  try {
    await sendNotification(inq, env, fetchImpl);
    await markEmailSent(db, inq.id, now);
    return 'sent';
  } catch (e) {
    // Log the reason code and the id only — never names, phones or message text.
    console.warn(`[email] inquiry ${inq.id} attempt ${inq.email_attempts + 1} failed: ${e.message}`);
    await markEmailFailed(db, inq.id, inq.email_attempts, e.message, now);
    return 'failed';
  }
}

/** Scheduled handler body: retries due notifications. */
export async function processOutbox(db, env, fetchImpl = fetch, now = new Date()) {
  if (!emailConfigured(env)) return { processed: 0, sent: 0, failed: 0, skipped: 'not_configured' };
  const due = await dueNotifications(db, now);
  let sent = 0, failed = 0;
  for (const inq of due) {
    (await attemptNotification(db, inq, env, fetchImpl, now)) === 'sent' ? sent++ : failed++;
  }
  return { processed: due.length, sent, failed };
}
