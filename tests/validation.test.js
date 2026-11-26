/**
 * Enquiry validation tests (originally the 1.x tests for server/enquiry-core.js).
 * The 1.x Vercel handler is gone; the same rules now live in
 * worker/src/validation.js and the HTTP behaviour is tested in tests/worker/.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateEnquiry } from '../worker/src/validation.js';

const NOW = 1_800_000_000_000;
const valid = (over = {}) => ({
  name: 'Asha Patil',
  business: 'Patil Sweets',
  phone: '+91 98220 12345',
  email: 'asha@example.com',
  city: 'Pune',
  service: 'creative_design',
  budget: '10k_25k',
  message: 'We are opening a second shop in Kothrud and need posters.',
  consent: true,
  website: '',
  startedAt: NOW - 60_000,
  lang: 'mr',
  ...over
});

/* ---------- validation ---------- */

test('accepts a complete, valid enquiry', () => {
  const r = validateEnquiry(valid(), NOW);
  assert.equal(r.ok, true);
  assert.equal(r.data.business, 'Patil Sweets');
});

test('email is optional', () => {
  assert.equal(validateEnquiry(valid({ email: '' }), NOW).ok, true);
});

test('reports each missing required field', () => {
  const r = validateEnquiry(valid({ name: '', business: ' ', phone: '', service: '', message: '', consent: false }), NOW);
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors).sort(), ['business', 'consent', 'message', 'name', 'phone', 'service']);
});

test('rejects malformed phone, email, unknown service and short message', () => {
  const r = validateEnquiry(valid({ phone: 'call me', email: 'nope@', service: 'hacking', message: 'too short' }), NOW);
  assert.equal(r.errors.phone, 'invalid');
  assert.equal(r.errors.email, 'invalid');
  assert.equal(r.errors.service, 'required');
  assert.equal(r.errors.message, 'tooShort');
});

test('honeypot, instant submissions and stale forms are treated as spam', () => {
  assert.equal(validateEnquiry(valid({ website: 'http://spam' }), NOW).spam, true);
  assert.equal(validateEnquiry(valid({ startedAt: NOW - 500 }), NOW).spam, true);
  assert.equal(validateEnquiry(valid({ startedAt: NOW - 1000 * 60 * 60 * 24 }), NOW).spam, true);
  assert.equal(validateEnquiry(valid({ startedAt: 'x' }), NOW).spam, true);
});

test('strips control characters and truncates long input', () => {
  const r = validateEnquiry(valid({ name: 'A\u0000sha\u0007 ' + 'x'.repeat(500) }), NOW);
  assert.equal(r.ok, true);
  assert.ok(!/[\u0000\u0007]/.test(r.data.name));
  assert.ok(r.data.name.length <= 80);
});

test('rejects non-object payloads', () => {
  assert.equal(validateEnquiry(null, NOW).ok, false);
  assert.equal(validateEnquiry([1, 2], NOW).ok, false);
});
