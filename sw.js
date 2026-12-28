const CACHE_NAME = 'ils-budget-v2';

// الملفات اللي هتتخزن عشان تشتغل offline
const PRECACHE = [
  './',
  './index.html',
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
];

const isSameOrigin = (url) => new URL(url, self.location.href).origin === self.location.origin;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(PRECACHE.map(async (url) => {
      try {
        const req = new Request(url, {
          mode: isSameOrigin(url) ? 'same-origin' : 'no-cors',
          cache: 'reload'
        });
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') await cache.put(url, res);
      } catch (e) {
        // لو ملف فشل نتجاهله، الباقي يتخزن
      }
    }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);

    // الصفحات: نجرب النت الأول عشان التحديثات تظهر، ولو مفيش نت نرجع للنسخة المخزنة
    if (req.mode === 'navigate') {
      try {
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone()).catch(() => {});
        return res;
      } catch (e) {
        const cached = await cache.match(req, { ignoreSearch: true });
        if (cached) return cached;
        const home = await cache.match('./');
        if (home) return home;
        return Response.error();
      }
    }

    // باقي الملفات (مكتبات، صور...): من الكاش الأول
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) return cached;

    try {
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') cache.put(req, res.clone()).catch(() => {});
      return res;
    } catch (e) {
      return Response.error();
    }
  })());
});
