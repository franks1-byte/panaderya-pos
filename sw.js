// Keeps a copy of the app on the phone so it opens without internet.
// Online: always fetch the newest file and refresh the copy.
// Offline: use the copy. Records are never kept here, only the app itself.
const CACHE = 'panaderya-v9';
const FILES = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest',
  'fonts/hanken-latin.woff2', 'fonts/hanken-latin-ext.woff2',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'src/account.js', 'src/app.js', 'src/config.js', 'src/backup.js', 'src/dates.js', 'src/dom.js', 'src/icons.js', 'src/ledger.js', 'src/money.js', 'src/qr.js', 'src/qrph.js', 'src/quantity.js',
  'src/reports.js', 'src/sample.js', 'src/store.js',
  'vendor/jsQR.js', 'vendor/qrcode.js', 'vendor/supabase.js',
  'src/views/breads.js', 'src/views/payqr.js', 'src/views/reports.js', 'src/views/sell.js', 'src/views/stock.js', 'src/views/utang.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))));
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
    // Ask the server every time. GitHub Pages lets browsers reuse files for ten
    // minutes, which would keep showing the old app after an update.
    fetch(request, { cache: 'no-cache' })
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
