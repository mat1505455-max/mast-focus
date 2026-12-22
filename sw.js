// Offline support. Network first, so a new deploy shows up on the next visit; the cache is only used when offline.
const CACHE = 'mast-focus-v6';
const FILES = [
    './', 'styles.css', 'manifest.webmanifest', 'privacy.html',
    'js/engine.js', 'js/strings.js', 'js/count.js', 'js/rope.js', 'js/push.js', 'js/hold.js', 'js/dial.js', 'js/mast.js', 'js/ships.js', 'js/voyages.js', 'js/card.js', 'js/app.js',
    'fonts/heebo-latin.woff2', 'images/icon-192.png', 'images/coin.svg'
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

// The voyage has ended. The push itself is empty; js/push.js left the text here. iOS wants a notification for every push.
self.addEventListener('push', (event) => {
    event.waitUntil((async () => {
        const note = await caches.match('./note', { cacheName: 'note' });
        const { title, body } = note ? await note.json() : { title: 'You made it through!', body: '' };
        (await self.registration.getNotifications()).forEach((notice) => notice.close());
        await self.registration.showNotification(title, { body, tag: 'voyage-end', icon: 'images/icon-192.png' });
    })());
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil(self.clients.matchAll({ type: 'window' }).then(([open]) => (open ? open.focus() : self.clients.openWindow('./'))));
});
