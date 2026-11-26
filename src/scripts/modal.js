/**
 * Video modal on <dialog>. Any element with data-play="<YouTube id>" and
 * data-title opens it. The privacy-enhanced (youtube-nocookie.com) iframe is
 * created only on play and destroyed on close, so nothing loads from YouTube
 * until then and audio always stops when the dialog closes.
 */
import { h, YT_ID_RE } from './dom.js';

const dialog = document.getElementById('video-modal');
const frame = document.getElementById('video-frame');
const titleEl = document.getElementById('video-modal-title');
const ytLink = document.getElementById('video-modal-yt');
const closeBtn = document.getElementById('video-modal-close');
let trigger = null;
let savedScroll = 0;

export function openVideo(youtubeId, title, opener) {
  if (!dialog || !YT_ID_RE.test(youtubeId)) return false;
  trigger = opener || document.activeElement;
  titleEl.textContent = title;
  ytLink.href = `https://www.youtube.com/watch?v=${youtubeId}`;
  frame.replaceChildren(
    h('iframe', {
      src: `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0&playsinline=1`,
      title,
      allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
      allowfullscreen: true,
      referrerpolicy: 'strict-origin-when-cross-origin'
    })
  );
  savedScroll = window.scrollY;
  document.documentElement.classList.add('is-modal-open');
  dialog.showModal();
  closeBtn.focus();
  return true;
}

function onClose() {
  frame.replaceChildren(); // removes the iframe → playback stops
  document.documentElement.classList.remove('is-modal-open');
  if (Math.abs(window.scrollY - savedScroll) > 2) window.scrollTo({ top: savedScroll, behavior: 'instant' });
  if (trigger && document.contains(trigger)) trigger.focus({ preventScroll: true });
  trigger = null;
}

if (dialog) {
  closeBtn.addEventListener('click', () => dialog.close());
  // Click on the backdrop (the dialog element itself, outside the inner box) closes.
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', onClose);
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-play]');
    if (btn && openVideo(btn.dataset.play, btn.dataset.title || '', btn)) e.preventDefault();
  });
}
