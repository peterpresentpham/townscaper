import { defineConfig } from 'vite';
export default defineConfig({ build: { chunkSizeWarningLimit: 900, rollupOptions: { input: ['index.html', 'gallery.html'] } } });
