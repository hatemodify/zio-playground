import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'url';

export default defineConfig({
  // The pose worker starts on demand. Discover its dependency now to avoid a
  // Vite page reload in the middle of camera setup on the first visit.
  optimizeDeps: { include: ['@mediapipe/tasks-vision'] },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: false,
      includeAssets: ['assets/audio/*.mp3', 'icons/*.svg', 'assets/kenney/**/*.png', 'assets/illustrations/*.svg', 'assets/toys/**/*.webp', 'assets/toys/**/*.png', 'assets/toys/**/*.txt', 'assets/toys/font/*.woff2', 'assets/twemoji/*.svg', 'assets/twemoji/CREDITS.md', 'assets/twemoji/LICENSE-GRAPHICS'],
      manifest: {
        name: '키즈에듀 - 유아 학습',
        short_name: '키즈에듀',
        description: '4~5세 유아를 위한 숫자, 한글, 영어 학습 앱',
        theme_color: '#4A90D9',
        background_color: '#FFF8E7',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        icons: [
          {
            src: '/icons/icon-192x192.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
          },
          {
            src: '/icons/icon-512x512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
          },
        ],
      },
      injectManifest: {
        globIgnores: ['**/mediapipe/**'],
        rollupFormat: 'iife',
      },
    }),
  ],
  build: { rollupOptions: { output: { manualChunks: { animation: ['motion'], validation: ['zod'] } } } },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
});
