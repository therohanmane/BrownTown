/**
 * CSV export. Two protections:
 *  - RFC 4180 quoting (commas, quotes, newlines inside fields);
 *  - spreadsheet formula injection: a cell starting with = + - @ (or tab/CR)
 *    is prefixed with ' so Excel/Sheets treat it as text, not a formula.
 * A UTF-8 BOM is added so Excel opens Devanagari text correctly.
 */
const COLUMNS = [
  ['id', 'Reference'], ['created_at', 'Received (UTC)'], ['status', 'Status'], ['name', 'Name'],
  ['business', 'Business'], ['city', 'City'], ['phone', 'Phone'], ['email', 'Email'], ['service', 'Service'],
  ['budget', 'Budget'], ['lang', 'Language'], ['message', 'Message'], ['notes', 'Internal notes'],
  ['archived_at', 'Archived (UTC)'], ['email_status', 'Email notification']
];

export function csvCell(value) {
  let s = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows) {
  const lines = [COLUMNS.map(([, label]) => csvCell(label)).join(',')];
  for (const r of rows) lines.push(COLUMNS.map(([key]) => csvCell(r[key])).join(','));
  return '﻿' + lines.join('\r\n') + '\r\n';
}
