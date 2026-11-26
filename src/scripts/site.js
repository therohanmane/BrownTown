/**
 * Runs on every page: sticky header shadow, mobile menu, theme toggle,
 * language-preference memory, reveal-on-scroll and YouTube thumbnail fallback.
 */
import { t } from '../i18n/index.js';
import { prefersReducedMotion } from './dom.js';

const THEME_KEY = 'inb_brand_theme';
const LANG_KEY = 'inb_brand_lang';
const safeSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

function initHeader() {
  const header = document.querySelector('.site-header');
  const menuBtn = document.getElementById('menu-btn');
  const mobileNav = document.getElementById('mobile-nav');
  if (!header || !menuBtn || !mobileNav) return;

  // Header shadow once the page has scrolled — a sentinel avoids a scroll listener.
  const sentinel = document.createElement('div');
  sentinel.className = 'scroll-sentinel';
  sentinel.setAttribute('aria-hidden', 'true');
  document.body.prepend(sentinel);
  new IntersectionObserver(([e]) => header.classList.toggle('is-scrolled', !e.isIntersecting)).observe(sentinel);

  const setMenu = (open) => {
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', t(open ? 'menuClose' : 'menuOpen'));
    menuBtn.querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu');
    mobileNav.hidden = !open;
    header.classList.toggle('menu-open', open);
  };
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menuBtn.focus();
    }
  });
  matchMedia('(min-width: 1024px)').addEventListener('change', (m) => { if (m.matches) setMenu(false); });

  // Remember the language a visitor picks, so "/" sends them there next time.
  document.querySelectorAll('.lang-btn[data-lang]').forEach((a) =>
    a.addEventListener('click', () => safeSet(LANG_KEY, a.dataset.lang))
  );
}

function initTheme() {
  const btn = document.getElementById('theme-btn');
  if (!btn) return;
  const root = document.documentElement;
  const isDark = () => {
    const explicit = root.getAttribute('data-theme');
    return explicit ? explicit === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  };
  const sync = () => {
    const dark = isDark();
    btn.setAttribute('aria-label', t(dark ? 'themeToLight' : 'themeToDark'));
    btn.setAttribute('aria-pressed', String(dark));
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b111d' : '#101827');
  };
  btn.addEventListener('click', () => {
    const next = isDark() ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    safeSet(THEME_KEY, next);
    sync();
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', sync);
  sync();
}

/** Short fade-and-rise for blocks below the fold (transform/opacity only). */
function initReveal() {
  if (prefersReducedMotion() || !('IntersectionObserver' in window)) return;
  const targets = '.section-head, .featured-grid > *, .track, .founder-portrait, .founder-copy, .founder-gallery, .principle, .coverage-figure, .work-empty > *, .case, .cta-band-inner';
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('is-revealed');
      io.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  const vh = window.innerHeight;
  document.querySelectorAll(targets).forEach((el, i) => {
    if (el.getBoundingClientRect().top < vh) return; // already visible: leave as-is
    el.classList.add('reveal');
    el.style.setProperty('--reveal-delay', `${(i % 4) * 60}ms`);
    io.observe(el);
  });
}

/** sddefault.jpg is missing for some uploads: fall back to the always-present hqdefault. */
function initThumbFallback() {
  const fix = (img) => { img.removeAttribute('srcset'); img.src = img.dataset.ytFallback; delete img.dataset.ytFallback; };
  document.querySelectorAll('img[data-yt-fallback]').forEach((img) => {
    if (img.complete && img.naturalWidth === 0) fix(img);
    else img.addEventListener('error', () => img.dataset.ytFallback && fix(img), { once: true });
  });
}

initHeader();
initTheme();
initReveal();
initThumbFallback();
