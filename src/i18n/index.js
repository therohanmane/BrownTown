/**
 * Browser-side translation helpers. Pages embed only the strings their
 * scripts need in <script type="application/json" id="i18n"> (a data block,
 * not executed), so the full three-language dictionary is never shipped.
 */
let cache;
const strings = () => {
  if (!cache) {
    try { cache = JSON.parse(document.getElementById('i18n')?.textContent || '{}'); } catch { cache = {}; }
  }
  return cache;
};

export const getLang = () => document.documentElement.lang || 'mr';

export function t(key, vars) {
  let s = strings()[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

export function num(n) {
  const lang = getLang();
  const locale = lang === 'en' ? 'en-IN' : `${lang}-IN-u-nu-deva`;
  return new Intl.NumberFormat(locale).format(n);
}
