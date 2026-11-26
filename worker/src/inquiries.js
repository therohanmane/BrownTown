/**
 * Inquiry repository — every SQL statement for the inquiries table lives here.
 * All values are bound parameters (?1, ?2 …); user input is never concatenated
 * into SQL text.
 */

export const STATUSES = ['NEW', 'CONTACTED', 'IN_PROGRESS', 'CLOSED'];
export const NOTES_MAX = 4000;
export const PAGE_MAX = 100;

// Email outbox retry schedule (minutes after each failed attempt).
export const RETRY_MINUTES = [1, 5, 15, 60, 180, 720];
export const MAX_EMAIL_ATTEMPTS = RETRY_MINUTES.length + 1;

const ADMIN_COLUMNS = `id, created_at, updated_at, name, business, city, phone, email, service, budget,
  message, lang, status, notes, archived_at, email_status, email_attempts, email_last_error`;

const LIST_COLUMNS = `id, created_at, name, business, city, phone, email, service, lang, status,
  archived_at, email_status`;

/** Inserts a validated enquiry. `emailEnabled` decides whether a notification is queued. */
export async function createInquiry(db, data, { now = new Date(), emailEnabled = true, id = crypto.randomUUID() } = {}) {
  const ts = now.toISOString();
  const row = {
    id,
    created_at: ts,
    updated_at: ts,
    name: data.name,
    business: data.business,
    city: data.city || '',
    phone: data.phone,
    email: data.email || '',
    service: data.service,
    budget: data.budget || '',
    message: data.message,
    lang: data.lang,
    consent_at: ts,
    email_status: emailEnabled ? 'PENDING' : 'SKIPPED',
    email_next_attempt_at: emailEnabled ? ts : null
  };
  await db
    .prepare(
      `INSERT INTO inquiries (id, created_at, updated_at, name, business, city, phone, email, service,
         budget, message, lang, consent_at, email_status, email_next_attempt_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)`
    )
    .bind(row.id, row.created_at, row.updated_at, row.name, row.business, row.city, row.phone, row.email,
      row.service, row.budget, row.message, row.lang, row.consent_at, row.email_status, row.email_next_attempt_at)
    .run();
  return row;
}

const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * Builds the WHERE clause shared by list, count and export.
 * filters: { status?, archived?: 'active'|'archived'|'all', q?, from?, to? }
 */
function whereClause(filters = {}) {
  const where = [];
  const params = [];
  const add = (sql, value) => { params.push(value); where.push(sql.replaceAll('?', `?${params.length}`)); };

  const archived = filters.archived || 'active';
  if (archived === 'active') where.push('archived_at IS NULL');
  else if (archived === 'archived') where.push('archived_at IS NOT NULL');

  if (filters.status && STATUSES.includes(filters.status)) add('status = ?', filters.status);
  if (filters.from) add('created_at >= ?', filters.from);
  if (filters.to) add('created_at < ?', filters.to);
  if (filters.q) {
    // Free-text search over contact fields. LIKE cannot use an index, but it runs
    // after the indexed status/archive/date conditions and behind LIMIT; fine for
    // the expected volume (hundreds–low thousands of rows). See docs/DATABASE_SCHEMA.md.
    const like = `%${escapeLike(filters.q.slice(0, 80))}%`;
    params.push(like);
    const p = `?${params.length}`;
    where.push(`(name LIKE ${p} ESCAPE '\\' OR business LIKE ${p} ESCAPE '\\' OR phone LIKE ${p} ESCAPE '\\'
      OR email LIKE ${p} ESCAPE '\\' OR city LIKE ${p} ESCAPE '\\')`);
  }
  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

/** Keyset pagination (newest first). `cursor` is "<created_at>|<id>" from the previous page. */
export async function listInquiries(db, filters = {}, { limit = 25, cursor } = {}) {
  const { sql, params } = whereClause(filters);
  const parts = [sql];
  if (cursor) {
    const [c, id] = String(cursor).split('|');
    if (c && id) {
      params.push(c, id);
      parts.push(`${sql ? 'AND' : 'WHERE'} (created_at < ?${params.length - 1} OR (created_at = ?${params.length - 1} AND id < ?${params.length}))`);
    }
  }
  const size = Math.min(Math.max(1, Number(limit) || 25), PAGE_MAX);
  params.push(size + 1);
  const { results } = await db
    .prepare(`SELECT ${LIST_COLUMNS} FROM inquiries ${parts.join(' ')} ORDER BY created_at DESC, id DESC LIMIT ?${params.length}`)
    .bind(...params)
    .all();
  const items = results.slice(0, size);
  const last = items[items.length - 1];
  return { items, nextCursor: results.length > size && last ? `${last.created_at}|${last.id}` : null };
}

export async function countByStatus(db) {
  const { results } = await db
    .prepare(`SELECT status, COUNT(*) AS n FROM inquiries WHERE archived_at IS NULL GROUP BY status`)
    .all();
  const counts = { total: 0, NEW: 0, CONTACTED: 0, IN_PROGRESS: 0, CLOSED: 0 };
  for (const r of results) { counts[r.status] = Number(r.n); counts.total += Number(r.n); }
  const archived = await db.prepare('SELECT COUNT(*) AS n FROM inquiries WHERE archived_at IS NOT NULL').first();
  const emailProblems = await db.prepare(`SELECT COUNT(*) AS n FROM inquiries WHERE email_status = 'FAILED'`).first();
  counts.archived = Number(archived?.n || 0);
  counts.emailFailed = Number(emailProblems?.n || 0);
  return counts;
}

export async function getInquiry(db, id) {
  return db.prepare(`SELECT ${ADMIN_COLUMNS} FROM inquiries WHERE id = ?1`).bind(id).first();
}

/** Applies { status?, notes?, archived? } and returns the updated row, or null if not found. */
export async function updateInquiry(db, id, patch, now = new Date()) {
  const sets = [];
  const params = [];
  const set = (col, value) => { params.push(value); sets.push(`${col} = ?${params.length}`); };
  if (patch.status !== undefined) set('status', patch.status);
  if (patch.notes !== undefined) set('notes', patch.notes);
  if (patch.archived === true) { params.push(now.toISOString()); sets.push(`archived_at = COALESCE(archived_at, ?${params.length})`); }
  if (patch.archived === false) sets.push('archived_at = NULL');
  if (!sets.length) return getInquiry(db, id);
  set('updated_at', now.toISOString());
  params.push(id);
  const res = await db.prepare(`UPDATE inquiries SET ${sets.join(', ')} WHERE id = ?${params.length}`).bind(...params).run();
  if (!res.meta?.changes) return null;
  return getInquiry(db, id);
}

/** Permanent deletion (data-erasure requests). Only archived records can be deleted. */
export async function deleteInquiry(db, id) {
  const res = await db.prepare('DELETE FROM inquiries WHERE id = ?1 AND archived_at IS NOT NULL').bind(id).run();
  return Number(res.meta?.changes || 0) > 0;
}

/** Rows for CSV export (same filters as the list), capped to keep within Worker limits. */
export async function exportInquiries(db, filters = {}, cap = 5000) {
  const { sql, params } = whereClause(filters);
  params.push(cap);
  const { results } = await db
    .prepare(`SELECT ${ADMIN_COLUMNS} FROM inquiries ${sql} ORDER BY created_at DESC LIMIT ?${params.length}`)
    .bind(...params)
    .all();
  return results;
}

/* ---------- Email outbox ---------- */

export async function dueNotifications(db, now = new Date(), limit = 20) {
  const { results } = await db
    .prepare(
      `SELECT ${ADMIN_COLUMNS} FROM inquiries
       WHERE email_status IN ('PENDING', 'FAILED') AND email_next_attempt_at IS NOT NULL AND email_next_attempt_at <= ?1
       ORDER BY email_next_attempt_at LIMIT ?2`
    )
    .bind(now.toISOString(), limit)
    .all();
  return results;
}

export async function markEmailSent(db, id, now = new Date()) {
  await db
    .prepare(`UPDATE inquiries SET email_status = 'SENT', email_attempts = email_attempts + 1,
      email_next_attempt_at = NULL, email_last_error = '' WHERE id = ?1`)
    .bind(id)
    .run();
}

export async function markEmailFailed(db, id, attemptsSoFar, reason, now = new Date()) {
  const attempts = attemptsSoFar + 1;
  const delay = RETRY_MINUTES[attempts - 1];
  const next = attempts >= MAX_EMAIL_ATTEMPTS || delay === undefined
    ? null
    : new Date(now.getTime() + delay * 60_000).toISOString();
  await db
    .prepare(`UPDATE inquiries SET email_status = 'FAILED', email_attempts = ?2, email_next_attempt_at = ?3,
      email_last_error = ?4 WHERE id = ?1`)
    .bind(id, attempts, next, String(reason).slice(0, 200))
    .run();
  return { attempts, next };
}

/** Lets an admin re-queue a notification that ran out of retries. */
export async function requeueEmail(db, id, now = new Date()) {
  const res = await db
    .prepare(`UPDATE inquiries SET email_status = 'PENDING', email_next_attempt_at = ?2 WHERE id = ?1 AND email_status = 'FAILED'`)
    .bind(id, now.toISOString())
    .run();
  return Number(res.meta?.changes || 0) > 0;
}
