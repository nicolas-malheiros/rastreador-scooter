import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react-swc';
import svgr from 'vite-plugin-svgr';
import { VitePWA } from 'vite-plugin-pwa';
import { viteStaticCopy } from 'vite-plugin-static-copy';

// Traccar backend used by the dev server proxy.
// Set TRACCAR_URL in .env.local (not committed), e.g. TRACCAR_URL=http://localhost:8082
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.TRACCAR_URL || 'http://localhost:8082';
  return {
  server: {
    port: 3000,
    proxy: {
      '/api/socket': target.replace(/^http/, 'ws'),
      '/api': target,
    },
  },
  build: {
    outDir: 'build',
    chunkSizeWarningLimit: 1100,
  },
  plugins: [
    svgr(),
    react(),
    VitePWA({
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'logo.svg'],
      workbox: {
        navigateFallbackDenylist: [/^\/api/],
        globPatterns: ['**/*.{js,css,html,woff,woff2,mp3}'],
        runtimeCaching: [
          {
            // Never cache Traccar API responses (session, positions, reports...).
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/api'),
            handler: 'NetworkOnly',
          },
          {
            // Raster/vector map tiles and glyphs from third-party tile servers.
            // Style JSONs are not matched, so provider changes are picked up immediately.
            urlPattern: ({ url, sameOrigin }) =>
              !sameOrigin &&
              (/\/\d+\/\d+\/\d+(@\dx)?(\.\w+|\/\w+)?$/.test(url.pathname) ||
                (/[?&]x=\d+/.test(url.pathname + url.search) &&
                  /[?&]z=\d+/.test(url.pathname + url.search)) ||
                /\.(pbf|mvt)$/.test(url.pathname)),
            handler: 'CacheFirst',
            options: {
              cacheName: 'map-tiles',
              expiration: {
                maxEntries: 1500,
                maxAgeSeconds: 7 * 24 * 60 * 60,
                purgeOnQuotaError: true,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      manifest: {
        id: '/',
        short_name: 'MALVEON',
        name: 'MALVEON Rastreamento',
        description:
          'Rastreamento em tempo real dos seus patinetes elétricos: mapa, alertas, cercas virtuais e relatórios.',
        lang: 'pt-BR',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        categories: ['navigation', 'travel', 'utilities', 'business'],
        background_color: '#0f1115',
        theme_color: '#0f1115',
        icons: [
          {
            src: '/pwa-64x64.png',
            sizes: '64x64',
            type: 'image/png',
          },
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        shortcuts: [
          {
            name: 'Mapa',
            short_name: 'Mapa',
            description: 'Ver os veículos no mapa',
            url: '/',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Relatórios',
            short_name: 'Relatórios',
            description: 'Abrir os relatórios',
            url: '/reports/combined',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
      },
    }),
    viteStaticCopy({
      targets: [
        { src: 'node_modules/@mapbox/mapbox-gl-rtl-text/dist/mapbox-gl-rtl-text.js', dest: '' },
      ],
    }),
  ],
  };
});
