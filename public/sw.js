// برايم تيم — عامل الخدمة: إشعارات الجوال (تصل والتطبيق مغلق)، والشبكة أولاً مع نسخة محفوظة عند انقطاع الإنترنت.
// لا يحفظ أي طلب إلى القاعدة (البيانات دائماً من الخادم).
const PREFIX = 'primeteam-';   // ذاكرة المتصفح مشتركة بين مواقع النطاق: لا نحذف إلا نسخنا
const CACHE = `${PREFIX}v3`;
const BASE = new URL('./', self.registration.scope);
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE)); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* رسالة غير مفهومة: تنبيه عام */ }
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window' });
    const seen = open.some((c) => c.visibilityState === 'visible' && c.focused);
    await self.registration.showNotification(m.title || 'برايم تيم', {
      body: m.body || '', tag: m.tag || 'pt', renotify: !seen, silent: seen, lang: 'ar', dir: 'rtl',
      icon: new URL('icons/icon-192.png', BASE).href, badge: new URL('icons/badge.png', BASE).href,
      vibrate: seen ? undefined : [200, 100, 200], data: { cafe: m.cafe || '' },
    });
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const { cafe } = e.notification.data || {};
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((c) => c.url.startsWith(BASE.href));
    if (open.length) { const c = open.find((x) => x.focused) || open[0]; await c.focus().catch(() => {}); c.postMessage({ type: 'pt-open', cafe }); return; }
    const to = new URL('./', BASE);
    if (cafe) to.searchParams.set('p', cafe);
    await self.clients.openWindow(to.href);
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(BASE.pathname)) return;
  if (url.pathname.includes('/assets/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((r) => r || (req.mode === 'navigate' ? caches.match(BASE.href) : undefined)).then((r) => r || Response.error())),
  );
});
