// Offline support. Network first, so a new deploy shows up on the next visit; the cache is only used when offline.
const CACHE = 'mast-focus-v3';
const FILES = [
    './', 'styles.css', 'manifest.webmanifest', 'iphone.html', 'privacy.html',
    'js/engine.js', 'js/strings.js', 'js/count.js', 'js/hold.js', 'js/dial.js', 'js/mast.js', 'js/ships.js', 'js/voyages.js', 'js/card.js', 'js/app.js',
    'fonts/heebo-latin.woff2', 'images/icon-192.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil(caches.keys()
        .then((keys) => Promise.all(keys.filter((key) => key.startsWith('mast-focus-') && key !== CACHE).map((key) => caches.delete(key))))
        .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
    event.respondWith(fetch(request).then((response) => {
        if (response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
        }
        return response;
    }).catch(async () => (await caches.match(request, { ignoreSearch: true })) || Response.error()));
});
