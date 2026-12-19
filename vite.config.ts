import fs from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(({mode}) => {
  const fileEnv = loadEnv(mode, process.cwd(), '');
  const kService = (process.env.K_SERVICE || fileEnv.K_SERVICE || '').trim();
  const explicitAppEnv = (process.env.APP_ENV || fileEnv.APP_ENV || '').trim().toLowerCase();
  const explicitViteEnv = (process.env.VITE_APP_ENV || fileEnv.VITE_APP_ENV || '').trim().toLowerCase();

  const isExplicitProdBuild =
    mode !== 'development' &&
    explicitAppEnv === 'production' &&
    explicitViteEnv !== 'development';

  const isDevelopmentBuild =
    mode === 'development' ||
    explicitAppEnv === 'development' ||
    explicitViteEnv === 'development' ||
    (!isExplicitProdBuild && kService.startsWith('ais-dev-')) ||
    (!isExplicitProdBuild && !kService.startsWith('ais-pre-'));

  const buildEnv = isDevelopmentBuild ? 'development' : 'production';

  // En build DEVELOPMENT (navigateur dev ou Capacitor Android dev),
  // la configuration de PRODUCTION n'est JAMAIS embarquée dans le bundle dist/.
  let prodConfig: Record<string, string> | null = null;
  if (!isDevelopmentBuild) {
    const prodPath = path.resolve(import.meta.dirname, 'firebase-applet-config.json');
    prodConfig = JSON.parse(fs.readFileSync(prodPath, 'utf8'));
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: false,
        includeAssets: [
          'favicon.ico',
          'favicon-16x16.png',
          'favicon-32x32.png',
          'apple-touch-icon.png',
          'assets/ministore-logo.png'
        ],
        manifest: {
          id: '/',
          name: 'MINISTORE Togo',
          short_name: 'MINISTORE',
          description:
            'Plateforme e-commerce multi-boutiques au Togo avec commandes WhatsApp, gestion des stocks et paiements Flooz & Mixx.',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          background_color: '#FDF4DE',
          theme_color: '#0F5132',
          lang: 'fr-TG',
          orientation: 'portrait-primary',
          categories: ['shopping', 'business'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable'
            }
          ]
        },
        workbox: {
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/manifest\.webmanifest$/],
          globPatterns: ['**/*.{js,css,html,ico,png,jpg,svg,webp,woff2}'],
          runtimeCaching: [
            {
              urlPattern: ({url}) =>
                url.pathname.startsWith('/api/') ||
                url.hostname.endsWith('googleapis.com') ||
                url.hostname.endsWith('firebaseapp.com') ||
                url.hostname.endsWith('firebaseio.com'),
              handler: 'NetworkOnly'
            },
            {
              urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 12,
                  maxAgeSeconds: 60 * 60 * 24 * 90
                }
              }
            }
          ]
        },
        devOptions: {
          enabled: true,
          type: 'module'
        }
      })
    ],
    define: {
      __MINISTORE_BUILD_ENV__: JSON.stringify(buildEnv),
      __MINISTORE_PROD_CONFIG__: JSON.stringify(prodConfig),
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable Vite 8 standalone WebSocket server on port 24678 when HMR is disabled.
      ws: process.env.DISABLE_HMR === 'true' ? false : undefined,
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
