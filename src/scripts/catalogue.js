/**
 * Newsroom catalogue: category filter, title search, sort and "show more".
 * Works on the build-time list (src/components/Catalogue.astro) by toggling
 * `hidden`, so cards are never re-created and stay indexable.
 */
import { t, num } from '../i18n/index.js';

const root = document.getElementById('catalogue');
if (root) {
  const PAGE = Number(root.dataset.pageSize) || 12;
  const grid = document.getElementById('video-grid');
  const items = [...grid.children];
  const count = document.getElementById('catalogue-count');
  const empty = document.getElementById('catalogue-empty');
  const more = document.getElementById('show-more');
  const search = document.getElementById('catalogue-search');
  const sort = document.getElementById('sort-select');
  const chips = [...root.querySelectorAll('[data-filter]')];
  const state = { category: 'all', q: '', sort: 'curated', visible: PAGE };

  const norm = (s) => s.normalize('NFC').toLowerCase().trim();
  const sorters = {
    curated: (a, b) => a.dataset.order - b.dataset.order,
    latest: (a, b) => (b.dataset.published || '').localeCompare(a.dataset.published || ''),
    popular: (a, b) => Number(b.dataset.views || 0) - Number(a.dataset.views || 0)
  };

  function render({ focusFrom } = {}) {
    const q = norm(state.q);
    const matches = items
      .filter((li) => (state.category === 'all' || li.dataset.category === state.category) && (!q || li.dataset.search.includes(q)))
      .sort(sorters[state.sort] || sorters.curated);
    // Re-order the DOM only when the sort changes the order.
    matches.forEach((li) => grid.append(li));
    const shown = new Set(matches.slice(0, state.visible));
    for (const li of items) {
      li.classList.remove('is-overflow');
      li.hidden = !shown.has(li);
    }
    count.textContent = t('showingCount', { shown: num(shown.size), total: num(matches.length) });
    empty.hidden = matches.length > 0;
    more.hidden = shown.size >= matches.length;
    if (focusFrom != null) matches[focusFrom]?.querySelector('.story-media')?.focus();
  }

  chips.forEach((chip) => chip.addEventListener('click', () => {
    state.category = chip.dataset.filter;
    state.visible = PAGE;
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    render();
  }));
  let timer;
  search?.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { state.q = search.value; state.visible = PAGE; render(); }, 120);
  });
  sort?.addEventListener('change', () => { state.sort = sort.value; render(); });
  more.addEventListener('click', () => {
    const from = state.visible;
    state.visible += PAGE;
    render({ focusFrom: from });
  });
  render();
}
