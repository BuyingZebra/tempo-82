'use strict';
// Bump the version when shipping a change to the app shell.
const root = self.registration.scope;
const prefix = 'tempo82:' + root + ':';
const cacheName = prefix + '51';
const assets = [
  './', 'timer.js', 'laps.js', 'training.css', 'training.js', 'receipt.css', 'receipt.js', 'debug.js', 'tempo-print.woff', 'page-mono.woff', 'saira-keys.woff', 'saira-legends.woff',
  'manifest.webmanifest', 'tempo-180.png', 'tempo-192.png', 'tempo-512.png'
].map(path => new URL(path, root).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    // Install the complete release or stay on the previous one.
    await cache.addAll(assets.map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== cacheName)
      .map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  const key = url.href === new URL('index.html', root).href ? root : url.href;
  if (!assets.includes(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const response = await cache.match(key);
    return response || fetch(request);
  })());
});
