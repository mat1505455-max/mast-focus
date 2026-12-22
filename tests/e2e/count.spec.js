const { test, expect } = require('@playwright/test');
const { openApp, tieUp, visible } = require('./helpers');

const SITE = 'https://mat1505455-max.github.io/mast-focus/';

// Serves the local files at the real address and records what would have been counted. Nothing reaches the counter.
async function onRealSite(page) {
    const counted = [];
    await page.route(`${SITE}**`, async (route) => route.fulfill({ response: await route.fetch({ url: route.request().url().replace(SITE, 'http://localhost:4173/') }) }));
    await page.route('https://abacus.jasoncameron.dev/**', async (route) => {
        const request = route.request();
        const headers = await request.allHeaders();
        counted.push(request.url().split('/hit/')[1]);
        expect(headers.referer).toBeUndefined();
        expect(headers.cookie).toBeUndefined();
        await route.fulfill({ json: { value: 1 } });
    });
    return counted;
}

test.use({ serviceWorkers: 'block' });

test('the real site counts visits, starts and endings, once each', async ({ page }) => {
    const counted = await onRealSite(page);
    await openApp(page, SITE);
    await page.reload();
    await tieUp(page);
    await page.clock.fastForward(25 * 60 * 1000);
    await expect(visible(page, 'end')).toBeVisible();
    await page.reload();
    await expect.poll(() => counted).toEqual(['mast-focus/open', 'mast-focus/tied-25', 'mast-focus/finished-25']);
});

test('people who asked not to be tracked are not counted', async ({ page }) => {
    const counted = await onRealSite(page);
    await page.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true }));
    await openApp(page, SITE);
    await tieUp(page);
    expect(counted).toEqual([]);
});
