/// <reference lib="webworker" />
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { ExpirationPlugin } from 'workbox-expiration';
import { PrecacheController, PrecacheRoute, cleanupOutdatedCaches } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, StaleWhileRevalidate } from 'workbox-strategies';

declare const self: ServiceWorkerGlobalScope;

// Reuse the previous worker's revisioned entries. Only executable assets and the
// document are required for an upgrade. A missing toy or voice must not block it.
const files = new PrecacheController();
files.addToCacheList(self.__WB_MANIFEST);
cleanupOutdatedCaches();
let replacingShell = false;

async function cacheMissing(group: 'app' | 'media') {
  const cache = await caches.open(files.strategy.cacheName);
  const saved = new Set((await cache.keys()).map((request) => request.url));
  const queue = [...files.getURLsToCacheKeys()].filter(([url, key]) => {
    const kind = /\.(?:html|js|css)$/.test(url) ? 'app' : 'media';
    return kind === group && !saved.has(key);
  });

  if (group === 'app') {
    // Some browsers check for another worker while navigating. An install
    // with the same HTML must not start that navigation again.
    replacingShell = !!self.registration.active && queue.some(([url]) => url.endsWith('/index.html'));
  }

  async function download() {
    for (let entry = queue.pop(); entry; entry = queue.pop()) {
      const [url, key] = entry;
      try {
        const response = await fetch(url, { cache: url === key ? 'default' : 'reload' });
        if (!response.ok) throw new Error('Could not cache ' + url);
        await cache.put(key, response);
      } catch (error) {
        if (group === 'app') throw error;
        // Offline or missing assets will be retried the next time we go online.
        if (!self.navigator.onLine) return;
      }
    }
  }
  await Promise.all(Array.from({ length: group === 'media' ? 6 : 10 }, download));
}

self.addEventListener('install', (event) => {
  event.waitUntil(cacheMissing('app').then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  const cleanup = files.activate(event);
  event.waitUntil(
    (async () => {
      await cleanup;
      await self.clients.claim();
      if (!replacingShell) return;
      replacingShell = false;
      // Old builds have no controllerchange listener. Only navigate a tab that
      // explicitly requested the upgrade. Never interrupt play or unsaved art.
      for (const tab of await self.clients.matchAll({ type: 'window' })) {
        const url = new URL(tab.url);
        if (url.pathname === '/numbers' && url.searchParams.get('update') === '1') {
          url.searchParams.delete('update');
          void tab.navigate(url.href).catch(() => {});
        }
      }
    })(),
  );
});

let warming: Promise<void> | undefined;
self.addEventListener('message', (event) => {
  if (event.data?.type === 'CHECK_LESSON_APP') {
    const entry = event.data.entry;
    // A new worker may serve exactly the same JS as the running document.
    if (typeof entry === 'string' && !files.getCacheKeyForURL(entry)) {
      event.source?.postMessage('NEW_LESSON_APP');
    }
    return;
  }
  if (event.data !== 'CACHE_LESSON_MEDIA' || !self.navigator.onLine) return;
  warming ??= cacheMissing('media').finally(() => {
    warming = undefined;
  });
  event.waitUntil(warming);
});

// Always check the server's HTML on navigation, including a return to an
// installed app. Offline, use the document that matches the installed scripts.
registerRoute(
  new NavigationRoute(async ({ request }) => {
    try {
      const response = await fetch(request, { cache: 'no-cache' });
      if (response.ok) return response;
    } catch {
      // The device is offline.
    }
    return (await files.matchPrecache('index.html')) ?? Response.error();
  }),
);
registerRoute(new PrecacheRoute(files));

registerRoute(
  /\/mediapipe\//,
  new CacheFirst({
    cacheName: 'mediapipe-model-runtime',
    plugins: [
      new ExpirationPlugin({ maxEntries: 8, maxAgeSeconds: 30 * 24 * 60 * 60 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  }),
);
registerRoute(
  /\.(?:png|jpg|jpeg|svg|gif|webp)$/,
  new CacheFirst({
    cacheName: 'images',
    plugins: [new ExpirationPlugin({ maxEntries: 100, maxAgeSeconds: 30 * 24 * 60 * 60 })],
  }),
);
registerRoute(
  /\.(?:woff2?|ttf|otf|eot)$/,
  new CacheFirst({
    cacheName: 'fonts',
    plugins: [new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 365 * 24 * 60 * 60 })],
  }),
);
registerRoute(/\.(?:js|css)$/, new StaleWhileRevalidate({ cacheName: 'static-resources' }));
