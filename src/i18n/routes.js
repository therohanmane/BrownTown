/**
 * Localized routes. Every page type exists once (src/pages/[lang]/…) and is
 * generated for each language: /mr/…, /hi/…, /en/….
 * Marathi is the default language; `/` sends visitors to /mr/ (or to the
 * language they chose before).
 */
export const LANGS = ['mr', 'hi', 'en'];
export const DEFAULT_LANG = 'mr';

export const LANG_META = {
  mr: { label: 'मराठी', short: 'मराठी', locale: 'mr_IN', bcp47: 'mr-IN' },
  hi: { label: 'हिन्दी', short: 'हिन्दी', locale: 'hi_IN', bcp47: 'hi-IN' },
  en: { label: 'English', short: 'EN', locale: 'en_IN', bcp47: 'en-IN' }
};

/** Page id → path segment (same slug in every language). */
export const PAGES = {
  home: '',
  about: 'about/',
  services: 'services/',
  work: 'work/',
  media: 'media/',
  contact: 'contact/',
  privacy: 'privacy/'
};

/** Pages shown in the main navigation, in order. */
export const NAV = [
  ['home', 'navHome'],
  ['about', 'navAbout'],
  ['services', 'navServices'],
  ['work', 'navWork'],
  ['media', 'navMedia'],
  ['contact', 'navContact']
];

export const pathFor = (lang, page = 'home') => `/${lang}/${PAGES[page] ?? ''}`;

export const langPaths = () => LANGS.map((lang) => ({ params: { lang } }));
