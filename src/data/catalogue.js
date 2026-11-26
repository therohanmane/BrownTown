/**
 * Video catalogue with verified metadata merged in (build time).
 * Titles/IDs: src/data/videos.js. Duration, publish date and view count come
 * only from src/data/video-meta.json (scripts/sync-youtube-meta.mjs, official
 * YouTube Data API). Without that file's data, the related UI is hidden.
 */
import { VIDEOS, FEATURED_IDS, CATEGORIES } from './videos.js';
import META from './video-meta.json';

export const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export const CATALOGUE = VIDEOS.filter((v) => YT_ID_RE.test(v.youtubeId)).map((v, order) => {
  const m = META.videos?.[v.youtubeId] || {};
  return {
    ...v,
    order,
    durationSeconds: m.durationSeconds ?? null,
    publishedAt: m.publishedAt ?? null,
    viewCount: Number.isFinite(m.viewCount) ? m.viewCount : null
  };
});

const byId = new Map(CATALOGUE.map((v) => [v.youtubeId, v]));
export const videoById = (id) => byId.get(id);
export const FEATURED = FEATURED_IDS.map((id) => byId.get(id)).filter(Boolean);
export const HAS_DATES = CATALOGUE.length > 0 && CATALOGUE.every((v) => v.publishedAt);
export const HAS_VIEWS = CATALOGUE.length > 0 && CATALOGUE.every((v) => v.viewCount != null);
export const CATEGORY_COUNTS = Object.fromEntries(CATEGORIES.map((c) => [c, CATALOGUE.filter((v) => v.category === c).length]));
export { CATEGORIES };

export function formatDuration(lang, sec) {
  if (!Number.isFinite(sec) || sec <= 0) return '';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, '0');
  const raw = h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
  if (lang === 'en') return raw;
  const digits = new Intl.NumberFormat(`${lang}-IN-u-nu-deva`, { useGrouping: false });
  return raw.replace(/\d/g, (d) => digits.format(Number(d)));
}

export function formatDate(lang, iso) {
  if (!iso) return '';
  const locale = lang === 'en' ? 'en-IN' : `${lang}-IN-u-nu-deva`;
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(iso));
}
