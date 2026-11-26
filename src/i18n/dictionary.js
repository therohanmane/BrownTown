/**
 * Build-time translation helpers used by Astro components.
 * Merges the original strings (strings.js) with the 2.0 additions
 * (strings-v2.js, Marathi-first; Hindi/English drafts for client review).
 */
import { STRINGS } from './strings.js';
import { STRINGS_V2 } from './strings-v2.js';
import { LANGS } from './routes.js';

export const DICT = Object.fromEntries(
  LANGS.map((lang) => [
    lang,
    { ...STRINGS[lang], ...Object.fromEntries(Object.entries(STRINGS_V2).map(([k, v]) => [k, v[lang]])) }
  ])
);

/** Keys whose Hindi/English text is a draft awaiting client review. */
export const DRAFT_KEYS = Object.keys(STRINGS_V2);

/** Returns t(key, vars) for one language. Missing keys throw at build time. */
export function useTranslations(lang) {
  const dict = DICT[lang];
  if (!dict) throw new Error(`Unknown language: ${lang}`);
  return (key, vars) => {
    let s = dict[key];
    if (s == null) throw new Error(`Missing translation "${key}" for "${lang}"`);
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  };
}

/** Picks the value for `lang` from a { mr, hi, en } object. */
export function pick(lang, obj) {
  if (obj == null) return '';
  if (typeof obj === 'string') return obj;
  return obj[lang] ?? obj.en ?? obj.mr ?? '';
}

/** Number with Devanagari digits for Marathi/Hindi. */
export function num(lang, n) {
  const locale = lang === 'en' ? 'en-IN' : `${lang}-IN-u-nu-deva`;
  return new Intl.NumberFormat(locale).format(n);
}

/** Subset of the dictionary that a page's browser scripts need. */
export function clientStrings(lang, keys) {
  const t = useTranslations(lang);
  return Object.fromEntries(keys.map((k) => [k, t(k)]));
}
