/**
 * Local photos (src/assets/media) by file name, for astro:assets <Picture>.
 * Astro generates AVIF/WebP/JPEG at build time; originals are never served.
 */
const files = import.meta.glob('../assets/media/*.{jpg,jpeg,png}', { eager: true, import: 'default' });
export const IMAGES = Object.fromEntries(Object.entries(files).map(([p, img]) => [p.split('/').pop(), img]));
export function image(name) {
  const img = IMAGES[name];
  if (!img) throw new Error(`Image not found in src/assets/media: ${name}`);
  return img;
}
