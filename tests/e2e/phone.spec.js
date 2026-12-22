const { test, expect } = require('@playwright/test');
const { visible, openApp, tieUp } = require('./helpers');

async function leaveFor(page, seconds) {
    const setHidden = (hidden) => page.evaluate((value) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
        document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
    await setHidden(true);
    await page.clock.fastForward(seconds * 1000);
    await setHidden(false);
}

test('coming back after a while asks what happened, and only a pull is logged', async ({ page }) => {
    await openApp(page);
    await tieUp(page);
    await leaveFor(page, 5);
    await expect(visible(page, 'tied')).toBeVisible();

    await leaveFor(page, 60);
    await expect(visible(page, 'away')).toBeVisible();
    await page.click('#away-locked');
    await expect(visible(page, 'tied')).toBeVisible();

    await leaveFor(page, 60);
    await page.click('#away-pulled');
    await expect(visible(page, 'anchor')).toBeVisible();
    await visible(page, 'anchor').locator('[data-go="back"]').click();
    await expect(visible(page, 'tied')).toBeVisible();
    await page.clock.fastForward(25 * 60 * 1000);
    await expect(page.locator('#end-body')).toHaveText('25 minutes, done. You got pulled 1 time and came back.');
});

test('coming back after the end shows the result, not the question', async ({ page }) => {
    await openApp(page);
    await tieUp(page);
    await leaveFor(page, 26 * 60);
    await expect(page.locator('#end-title')).toHaveText('You stayed tied.');
});

test('a real finger can pull the dial and hold the button', async ({ page }) => {
    await page.goto('/');
    const cdp = await page.context().newCDPSession(page);
    const dial = await page.locator('.dial').boundingBox();
    const ring = (x, y) => [{ x: dial.x + dial.width * x, y: dial.y + dial.height * y }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: ring(0.9, 0.5) });
    for (const [x, y] of [[0.85, 0.7], [0.7, 0.85], [0.5, 0.91]]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: ring(x, y) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.locator('.dial-number')).toHaveText('60:00');

    const box = await page.locator('#tie .hold').boundingBox();
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await page.waitForTimeout(2000);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: point.x + 6, y: point.y + 6 }] });
    await expect(visible(page, 'tied')).toBeVisible({ timeout: 6000 });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
});
