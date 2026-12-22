// Notifications on the phone: one when you are tied, that stays on the Lock Screen, and one when the voyage ends.
// The first is shown from here. For the second a small server knocks when the time is up (see server/worker.js), and
// sw.js shows the text that was left for it here, so the server never sees it.
(function (root) {
    const MF = root.MF = root.MF || {};
    const SERVER = 'https://mast-focus-push.mast-focus-push.workers.dev';
    const NOTE = './note'; // where sw.js finds the text

    const supported = 'serviceWorker' in navigator && 'PushManager' in root && 'Notification' in root;
    const allowed = () => supported && Notification.permission === 'granted';
    const canAsk = () => supported && Notification.permission === 'default';

    // One at a time and in order, so untying right after tying can't be overtaken. Notifications are optional: errors are dropped.
    let queue = Promise.resolve();
    const later = (work) => { if (allowed()) queue = queue.then(work).catch(() => {}); return queue; };

    const tell = (endpoint, seconds) => fetch(`${SERVER}/voyage`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
        body: JSON.stringify({ endpoint, seconds })
    });

    async function subscribe(registration) {
        const existing = await registration.pushManager.getSubscription();
        if (existing) return existing;
        const response = await fetch(`${SERVER}/key`, { credentials: 'omit', referrerPolicy: 'no-referrer' });
        return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: await response.text() });
    }

    const closeAll = async (registration) => (await registration.getNotifications()).forEach((notice) => notice.close());

    // `tied` is shown now, and `ended` ({ title, body }) when the time comes
    const start = ({ endsAt, tied, ended }) => later(async () => {
        const registration = await navigator.serviceWorker.ready;
        await (await caches.open('note')).put(NOTE, new Response(JSON.stringify(ended)));
        await closeAll(registration);
        await registration.showNotification(tied, { tag: 'voyage', silent: true, icon: 'images/icon-192.png' });
        const { endpoint } = await subscribe(registration);
        await tell(endpoint, Math.max(0, Math.round((endsAt - Date.now()) / 1000)));
    });

    const cancel = () => later(async () => {
        const registration = await navigator.serviceWorker.ready;
        await closeAll(registration);
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) await tell(subscription.endpoint, null);
    });

    // Phones show their question only in answer to a tap
    const ask = async () => supported && (await Notification.requestPermission()) === 'granted';

    MF.push = { canAsk, ask, start, cancel, SERVER };
})(globalThis);
