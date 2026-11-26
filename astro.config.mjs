// INBrownTown 2.0 — Astro configuration (static output for Cloudflare Pages).
// Docs: docs/ARCHITECTURE.md
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import pagesOutput from './integrations/pages-output.mjs';

const env = loadEnv(process.env.NODE_ENV || 'production', process.cwd(), '');
// The production domain is not confirmed yet. Without PUBLIC_SITE_URL the build
// omits canonical/og:url/sitemap instead of pointing at an unverified domain.
const site = (env.PUBLIC_SITE_URL || '').replace(/\/+$/, '') || undefined;

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'always',
  build: {
    format: 'directory',
    // Keep CSS in files so the CSP can stay at style-src 'self'.
    inlineStylesheets: 'never'
  },
  // Language prefixes are handled by our own [lang] routes (see src/i18n/routes.js).
  integrations: [pagesOutput()],
  devToolbar: { enabled: false },
  server: { port: 4321 }
});
