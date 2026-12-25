const VERSION = '22-v10';
const SHELL = ['/', '/brand/mustar-192.png', '/brand/mustar-512.png', '/brand/logo.webp'];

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

// Network first (so deploys show up immediately), falling back to cache when offline.
// Only same-origin requests are cached; Supabase traffic always goes straight to the network.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  if (new URL(e.request.url).pathname.startsWith('/api/')) return; // personal answers are never kept on the device
  const nav = e.request.mode === 'navigate';
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const res = await fetch(e.request);
      if (res && res.ok) cache.put(e.request, res.clone());
      return res;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: nav })) || (nav ? cache.match('/') : Response.error());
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
    await self.clients.openWindow(habit ? `/?done=${habit}` : '/');
  })());
});
