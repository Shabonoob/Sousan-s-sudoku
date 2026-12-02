'use strict';

// Bump VERSION whenever any of the files in SHELL changes.
const VERSION = '1.1.0';
const CACHE_PREFIX = `solo-sudoku-pwa:${self.registration.scope}:`;
const CACHE_NAME = CACHE_PREFIX + VERSION;
const LEGACY_CACHE_PREFIX = `solo-sudoku-${self.registration.scope}-`;
const scope = new URL(self.registration.scope);
const entry = new URL('index.html', scope);
const SHELL = [
  entry.href,
  new URL('manifest.webmanifest', scope).href,
  new URL('icons/apple-touch-icon.png', scope).href,
  new URL('icons/icon-192.png', scope).href,
  new URL('icons/icon-512.png', scope).href,
  new URL('icons/maskable-512.png', scope).href
];
const shellURLs = new Set(SHELL);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    // The browser commits addAll as a batch. A failed install leaves the
    // active worker and its previously cached release available.
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(SHELL.map(url => new Request(url, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const previous = names.filter(name => name !== CACHE_NAME
      && (name.startsWith(CACHE_PREFIX) || name.startsWith(LEGACY_CACHE_PREFIX)));
    await Promise.all(previous.map(name => caches.delete(name)));
    // The current game runs from the already loaded document. Claiming it
    // does not reload the page, and Cache Storage is separate from saves.
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;

  let cacheKey;
  if (request.mode === 'navigate') {
    if (url.pathname !== scope.pathname && url.pathname !== entry.pathname) return;
    cacheKey = entry.href;
  } else {
    url.search = '';
    if (!shellURLs.has(url.href)) return;
    cacheKey = url.href;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(cacheKey);
    return cached || fetch(request);
  })());
});
