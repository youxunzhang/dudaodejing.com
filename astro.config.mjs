import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || 'https://dudaodejing.com',
  output: 'static',
  trailingSlash: 'always',
  redirects: { '/zh/': { destination: '/', status: 308 }, '/zh/reader/': { destination: '/', status: 308 } },
  integrations: [sitemap({ filter: (page) => !['/zh/', '/zh/reader/'].includes(new URL(page).pathname) })]
});
