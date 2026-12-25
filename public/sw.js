const VERSION = '22-v12';
const SHELL = ['/', '/brand/icon-192.png', '/brand/icon-512.png'];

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

// Sent by the server (lib/push-server.ts), so it arrives even when the app is closed.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.title || 'Mustar Plan', {
    body: d.body || '', tag: d.tag || 'mustar', renotify: true, vibrate: [200, 100, 200],
    icon: '/brand/icon-192.png', badge: '/brand/icon-badge.png',
    data: { habit: d.habit, view: d.view }, actions: d.habit ? [{ action: 'done', title: '✓ Done' }] : [],
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const view = e.notification.data?.view;
  const habit = e.action === 'done' ? e.notification.data?.habit : null;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (wins.length) {
      await wins[0].focus();
      if (habit) wins[0].postMessage({ done: habit });
      return;
    }
    await self.clients.openWindow(habit ? `/?done=${habit}` : view ? `/?view=${view}` : '/');
  })());
});
