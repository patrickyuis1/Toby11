import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` → installable offline PWA in dist/.
// `npm run build:preview` → one self-contained HTML file in dist-preview/ (for sharing a playable preview).
export default defineConfig(({ mode }) => {
  const single = mode === 'preview-single';
  return {
    plugins: [
      react(),
      tailwindcss(),
      single
        ? viteSingleFile()
        : VitePWA({
            injectRegister: null,
            registerType: 'autoUpdate',
            includeAssets: ['favicon.svg', 'icon-192.png', 'icon-512.png'],
            manifest: {
              name: 'Toby 11+ — GL Assessment Explorer',
              short_name: 'Toby 11+',
              description: 'Calm, daily 11+ practice for the Trafford GL Assessment.',
              theme_color: '#123b3a',
              background_color: '#f7f4ec',
              display: 'standalone',
              orientation: 'any',
              start_url: '.',
              icons: [
                { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
                { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
                { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
              ],
            },
            workbox: {
              globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
              maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
            },
          }),
    ],
    base: './',
    build: single
      ? { outDir: 'dist-preview', assetsInlineLimit: 100_000_000, cssCodeSplit: false, chunkSizeWarningLimit: 6000 }
      : { outDir: 'dist', chunkSizeWarningLimit: 1300 },
    worker: { format: 'es' as const },
  };
});
