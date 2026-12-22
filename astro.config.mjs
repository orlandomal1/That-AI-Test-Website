import { defineConfig, envField } from 'astro/config';
import vercel from '@astrojs/vercel';
import sitemap from '@astrojs/sitemap';
import { shouldNoindex } from './src/lib/seo.ts';

export default defineConfig({
  site: 'https://thataiconsultancy.com',
  output: 'static',
  // Static pages, plus the one on-demand route: /api/contact (prerender = false).
  adapter: vercel(),
  env: {
    schema: {
      // Set in Vercel project settings and in a local .env (see .env.example). Optional here so a
      // build without them still succeeds; the endpoint answers 503 until both are set.
      RESEND_API_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      CONTACT_FROM: envField.string({ context: 'server', access: 'secret', optional: true }),
      CONTACT_TO: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Local test harness only: point the send at a stub instead of api.resend.com.
      RESEND_API_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
  trailingSlash: 'never',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  // Port 3000 keeps every existing screenshot instruction in CLAUDE.md working verbatim.
  server: { port: 3000, host: true },
  prefetch: false,
  integrations: [sitemap({ filter: (page) => !shouldNoindex(new URL(page).pathname) })],
});
