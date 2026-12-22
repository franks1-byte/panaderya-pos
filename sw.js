// Keeps a copy of the app on the phone so it opens without internet.
// Online: always fetch the newest file and refresh the copy.
// Offline: use the copy.
const CACHE = 'panaderya-v2';
const FILES = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest',
  'fonts/archivo-latin.woff2', 'fonts/archivo-latin-ext.woff2',
  'fonts/gabarito-latin.woff2', 'fonts/gabarito-latin-ext.woff2',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'src/app.js', 'src/art.js', 'src/backup.js', 'src/dom.js', 'src/ledger.js', 'src/money.js',
  'src/reports.js', 'src/sample.js', 'src/store.js',
  'src/views/reports.js', 'src/views/sell.js', 'src/views/stock.js', 'src/views/utang.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
        }
        return response;
      })
      .catch(() => caches.match(request, { ignoreSearch: true })),
  );
});
