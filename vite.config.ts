import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

// The only place that knows the public address. Search engines need absolute links.
const SITE_URL = 'https://cloudbay.peter-present.xyz';
const withSite = (text: string) => text.replaceAll('%SITE_URL%', SITE_URL);

// Fills in the address in the pages, and in the files crawlers read.
const seo: Plugin = {
  name: 'seo',
  transformIndexHtml: { order: 'pre', handler: withSite },
  generateBundle() {
    for (const fileName of ['robots.txt', 'sitemap.xml', 'llms.txt'])
      this.emitFile({ type: 'asset', fileName, source: withSite(readFileSync(`seo/${fileName}`, 'utf8')) });
  },
};

export default defineConfig({
  plugins: [seo],
  // The browser tests and the docs use this port too, so fail instead of moving to another one.
  server: { port: 3002, strictPort: true },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: { input: ['index.html', 'vi/index.html', 'en/index.html', 'gallery.html'] },
  },
});
