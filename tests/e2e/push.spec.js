const { test, expect } = require('@playwright/test');
const { openApp, tieUp, visible } = require('./helpers');

const ENDPOINT = 'https://web.push.apple.com/test';

// A phone that can get notifications: the permission and the subscription are pretended, the service worker is real
async function onPhone(page, permission) {
    const told = [];
    await page.route('https://*.workers.dev/**', async (route) => {
        const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
        if (route.request().method() === 'POST') told.push(route.request().postDataJSON());
        await route.fulfill({ headers, body: route.request().url().endsWith('/key') ? 'BKey' : '' });
    });
    await page.addInitScript(([start, endpoint]) => {
        window.shown = [];
        let state = sessionStorage.permission || start;
        Object.defineProperty(Notification, 'permission', { get: () => state });
        Notification.requestPermission = async () => { state = sessionStorage.permission = 'granted'; return state; };
        PushManager.prototype.getSubscription = async () => (window.subscribed ? { endpoint } : null);
        PushManager.prototype.subscribe = async () => { window.subscribed = true; return { endpoint }; };
        ServiceWorkerRegistration.prototype.showNotification = async (title) => { window.shown.push(title); };
        ServiceWorkerRegistration.prototype.getNotifications = async () => [];
    }, [permission, ENDPOINT]);
    return told;
}

test('asking once, on the tied screen, and then every voyage is announced', async ({ page }) => {
    const told = await onPhone(page, 'default');
    const errors = await openApp(page);
    await tieUp(page);
    expect(told).toEqual([]);
    await page.click('#notify');
    await expect(page.locator('#notify')).toBeHidden();
    await expect.poll(() => told).toEqual([{ endpoint: ENDPOINT, seconds: 1500 }]);
    expect(await page.evaluate(() => window.shown)).toEqual(['Tied to the mast until 12:25']);
    expect(await page.evaluate(async () => (await caches.match('./note', { cacheName: 'note' })).json())).toEqual({ title: 'You made it through!', body: '25 minutes, 25 coins.' });

    await page.clock.fastForward(25 * 60 * 1000);
    await visible(page, 'end').locator('[data-go="home"]').click();
    await tieUp(page);
    await expect(page.locator('#notify')).toBeHidden();
    await expect.poll(() => told.length).toBe(2);
    expect(errors).toEqual([]);
});

test('leaving early cancels the notification', async ({ page }) => {
    const told = await onPhone(page, 'granted');
    await openApp(page);
    await tieUp(page);
    await expect.poll(() => told.length).toBe(1);
    await page.click('#untie');
    await page.clock.runFor(61 * 1000);
    await page.click('#leave');
    await expect.poll(() => told.at(-1)).toEqual({ endpoint: ENDPOINT, seconds: null });
});

test('a phone that said no is not asked again, and nothing is sent', async ({ page }) => {
    const told = await onPhone(page, 'denied');
    await openApp(page);
    await tieUp(page);
    await expect(page.locator('#notify')).toBeHidden();
    expect(told).toEqual([]);
});
