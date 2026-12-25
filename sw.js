/* Flip Calculator service worker — cache the whole app for card-show use. */
const CACHE = 'flip-calc-v32';
const PRECACHE = [
  './',
  './index.html',
  './css/styles.css',
  './js/hobby.js',
  './js/who.js',
  './js/math.js',
  './js/share.js',
  './js/app.js',
  './js/tools.js',
  './js/feed.js',
  './js/private.js',
  './js/hotlist.js',
  './js/theme.js',
  './js/haptics.js',
  './js/cotd.js',
  './js/navmap.js',
  './js/nav.js',
  './js/changelog.js',
  './js/backup.js',
  './js/onboard.js',
  './js/backup-ui.js',
  './js/cards.js',
  './js/cardpage.js',
  './js/tags.js',
  './js/vendor/qrcode.js',
  './js/home.js',
  './js/ladder.js',
  './js/decode.js',
  './js/wins.js',
  './js/extras.js',
  './js/scan.js',
  './data/hotlist.json',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Live FX is optional. The app keeps the last saved rate in localStorage.
  if (url.hostname === 'open.er-api.com') {
    event.respondWith(
      fetch(req).catch(() => new Response(JSON.stringify({ result: 'error' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      }))
    );
    return;
  }

  if (url.hostname === 'gist.githubusercontent.com') {
    const cacheKey = url.origin + url.pathname;
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(cacheKey, copy));
        }
        return res;
      }).catch(() => caches.match(cacheKey))
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (url.pathname.endsWith('/data/hotlist.json') || url.pathname.endsWith('data/hotlist.json')) {
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }))
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() => {
        if (req.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return caches.match('./');
      });
    })
  );
});
