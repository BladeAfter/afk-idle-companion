// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    plugins: [
      // Asset-only cache worker: public game art persists across Telegram reopens.
      // Never caches pages, server functions or APIs, so no private account data is stored.
      VitePWA({
        outDir: "dist/client",
        filename: "sw.js",
        registerType: "autoUpdate",
        injectRegister: null,
        manifest: false,
        devOptions: { enabled: false },
        workbox: {
          navigateFallback: null,
          globPatterns: [],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          runtimeCaching: [
            {
              // Content-hashed bundles and CDN assets never change: serve from device.
              urlPattern: ({ url, sameOrigin }) => sameOrigin && (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/__l5e/assets-v1/")),
              handler: "CacheFirst",
              options: { cacheName: "im-static-v1", expiration: { maxEntries: 1500, maxAgeSeconds: 60 * 60 * 24 * 60, purgeOnQuotaError: true }, cacheableResponse: { statuses: [0, 200] } },
            },
            {
              // Unhashed public art: instant from device, refreshed in background.
              urlPattern: ({ url, sameOrigin, request }) => sameOrigin && /^\/(combat|summon|menu|language)\//.test(url.pathname) && ["image", "audio", "font", ""].includes(request.destination),
              handler: "StaleWhileRevalidate",
              options: { cacheName: "im-public-art-v1", expiration: { maxEntries: 1500, maxAgeSeconds: 60 * 60 * 24 * 30, purgeOnQuotaError: true }, cacheableResponse: { statuses: [200] } },
            },
          ],
        },
      }),
    ],
  },
});
