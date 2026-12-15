const VERSION = '22-v3';
const SHELL = ['./', 'index.html', 'app.js', 'firebase.js', 'firebase-config.js', 'styles.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'img/hero.jpg', 'img/hero-640.jpg'];
// Only these are cached. Firebase Auth/Firestore traffic (googleapis.com) always goes straight to the network.
const CACHEABLE = [self.location.origin, 'https://cdn.tailwindcss.com', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com', 'https://www.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network first (so edits show up immediately), falling back to cache when offline.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (!CACHEABLE.some((o) => e.request.url.startsWith(o))) return;
  const nav = e.request.mode === 'navigate';
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const res = await fetch(e.request);
      if (res && (res.ok || res.type === 'opaque')) cache.put(e.request, res.clone());
      return res;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: nav })) || (nav ? cache.match('index.html') : Response.error());
    }
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const habit = e.action === 'done' ? e.notification.data?.habit : null;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (wins.length) {
      await wins[0].focus();
      if (habit) wins[0].postMessage({ done: habit });
      return;
    }
    await self.clients.openWindow(habit ? `./?done=${habit}` : './');
  })());
});
