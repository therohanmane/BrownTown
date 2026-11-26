/**
 * Enquiry validation — shared by the Cloudflare Worker (worker/src/index.js)
 * and the Astro contact form (option lists in src/components/EnquiryForm.astro).
 * Pure JavaScript: no Node or Workers APIs, so it runs in both runtimes.
 * Error values are codes; the browser localises them.
 */

export const SERVICE_VALUES = [
  'digital_campaign',
  'creative_design',
  'business_spotlight',
  'branded_video',
  'media_partnership',
  'other'
];

export const BUDGET_VALUES = ['', 'under_10k', '10k_25k', '25k_50k', 'above_50k', 'not_sure'];

const LIMITS = {
  name: 80,
  business: 120,
  city: 60,
  email: 120,
  phone: 20,
  message: 2000,
  messageMin: 20
};

// Submissions faster than this after the form rendered are treated as bots.
const MIN_FILL_MS = 3000;
// Form timestamps older than this are rejected (stale or replayed payloads).
const MAX_FORM_AGE_MS = 1000 * 60 * 60 * 6;
export const MAX_BODY_BYTES = 16 * 1024;

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;
// Indian mobile (optionally +91 / 0 prefixed) or a general international number.
const PHONE_RE = /^\+?[0-9][0-9\s-]{7,18}[0-9]$/;

const clean = (value, max) =>
  typeof value === 'string'
    ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max)
    : '';

/**
 * Validates a raw payload. Returns { ok, data } or { ok:false, errors, spam }.
 * `errors` maps field name -> error code; the browser localises the codes.
 */
export function validateEnquiry(raw, now = Date.now()) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: { form: 'invalid' } };
  }

  // Honeypot: real visitors never see or fill this field.
  if (typeof raw.website === 'string' && raw.website.trim() !== '') {
    return { ok: false, spam: true, errors: { form: 'rejected' } };
  }

  const startedAt = Number(raw.startedAt);
  if (!Number.isFinite(startedAt) || now - startedAt < MIN_FILL_MS || now - startedAt > MAX_FORM_AGE_MS) {
    return { ok: false, spam: true, errors: { form: 'rejected' } };
  }

  const data = {
    name: clean(raw.name, LIMITS.name),
    business: clean(raw.business, LIMITS.business),
    city: clean(raw.city, LIMITS.city),
    email: clean(raw.email, LIMITS.email),
    phone: clean(raw.phone, LIMITS.phone),
    service: clean(raw.service, 40),
    budget: clean(raw.budget, 20),
    message: clean(raw.message, LIMITS.message),
    lang: ['mr', 'hi', 'en'].includes(raw.lang) ? raw.lang : 'mr',
    consent: raw.consent === true
  };

  const errors = {};
  if (data.name.length < 2) errors.name = 'required';
  if (data.business.length < 2) errors.business = 'required';
  if (!data.phone) errors.phone = 'required';
  else if (!PHONE_RE.test(data.phone)) errors.phone = 'invalid';
  if (data.email && !EMAIL_RE.test(data.email)) errors.email = 'invalid';
  if (!SERVICE_VALUES.includes(data.service)) errors.service = 'required';
  if (!BUDGET_VALUES.includes(data.budget)) errors.budget = 'invalid';
  if (data.message.length < LIMITS.messageMin) errors.message = data.message ? 'tooShort' : 'required';
  if (!data.consent) errors.consent = 'required';

  // Link-stuffed messages are almost always spam.
  if ((data.message.match(/https?:\/\//gi) || []).length > 3) errors.message = 'invalid';

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, data };
}
