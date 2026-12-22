// Anonymous counting: adds 1 to a public counter, for example "finished-25". Nothing about the person is sent: no id,
// no cookie, no time, no address of the page. It runs only on the real site, and not for people who asked not to be tracked.
(function (root) {
    const MF = root.MF = root.MF || {};
    const COUNTER = 'https://abacus.jasoncameron.dev';
    const NAMESPACE = 'mast-focus';

    function count(event) {
        if (root.location.host !== new URL(MF.SITE).host) return;
        if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
        fetch(`${COUNTER}/hit/${NAMESPACE}/${event}`, { credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true, cache: 'no-store' })
            .catch(() => {}); // offline or blocked: the app doesn't need it
    }

    // Once per visit, however many times the page is reloaded
    function countVisit() {
        try {
            if (sessionStorage.getItem('mast_focus_counted')) return;
            sessionStorage.setItem('mast_focus_counted', '1');
        } catch (e) { return; }
        count('open');
    }

    MF.count = { count, countVisit, COUNTER, NAMESPACE };
})(globalThis);
