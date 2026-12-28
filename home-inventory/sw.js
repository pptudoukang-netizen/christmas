'use strict';
// This cache belongs to this project only. User photos and API calls are never cached here.
const prefix = 'shiwuji-app-';
const version = prefix + '4';
const shell = ['./','./index.html','./style.css','./icons.js','./storage.js','./app.js',
  './batch.js','./batch.css','./manifest.webmanifest','./assets/logo.svg','./assets/banner.webp','./assets/shelf1.webp',
  './assets/shelf2.webp','./assets/icon-192.png','./assets/icon-512.png'];
const urls = new Set(shell.map(path => new URL(path,self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version);
    await cache.addAll([...urls].map(url => new Request(url, {cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !urls.has(event.request.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    return await cache.match(event.request) || fetch(event.request);
  })());
});
