const { test, expect } = require('@playwright/test');
const { visible, openApp, holdFor, tieUp, dragDial } = require('./helpers');

test('the dial: drag, tap and keys choose 5 to 120 minutes', async ({ page }) => {
    await openApp(page);
    const dial = page.locator('.dial');
    const expectMinutes = async (n) => {
        await expect(dial).toHaveAttribute('aria-valuenow', String(n));
        await expect(page.locator('.dial-number')).toHaveText(`${String(n).padStart(2, '0')}:00`);
    };
    await expectMinutes(25);
    await dragDial(page, [25, 70]);
    await expectMinutes(70);
    await dragDial(page, [45]);
    await expectMinutes(45);
    // Pulling past the top stops at the end instead of jumping to the other side
    await dragDial(page, [45, 100, 135]);
    await expectMinutes(120);
    await dragDial(page, [30, -20]);
    await expectMinutes(5);
    await dial.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('PageUp');
    await expectMinutes(25);
    await page.keyboard.press('End');
    await expectMinutes(120);
});

test('a full session: choose, tie, survive a reload, finish, share, and see the voyage', async ({ page }) => {
    const errors = await openApp(page);
    await dragDial(page, [25, 50]);
    const before = await page.locator('.dial').boundingBox();
    await tieUp(page);
    expect(await page.locator('.dial').boundingBox()).toEqual(before); // the dial you turned is the clock, in the same place
    await expect(page.locator('.dial-number')).toHaveText('50:00');
    await page.clock.runFor(1000);
    await expect(page.locator('.dial-number')).toHaveText('49:59');
    await dragDial(page, [50, 10]); // and it can't be turned any more
    await expect(page.locator('.dial-number')).toHaveText('49:59');
    await expect(page.locator('.mast-turn.on')).toHaveCount(5);

    await page.clock.runFor(25 * 60 * 1000);
    await expect(page.locator('.mast-turn.on')).toHaveCount(3); // the rope unwinds from the mast
    const rope = await page.locator('.dial-pulled').getAttribute('stroke-dasharray');
    expect(parseFloat(rope)).toBeCloseTo(25, 0); // and gets shorter on the dial
    await page.reload();
    await expect(visible(page, 'tied')).toBeVisible();
    await expect(page.locator('.dial-number')).toHaveText(/^24:5\d$/);

    await page.clock.fastForward(25 * 60 * 1000);
    await expect(page.locator('#end-title')).toHaveText('You made it through!');
    await expect(page.locator('#end-body')).toHaveText('50 minutes, 50 coins. Voyage number 1.');
    await expect(page.locator('.mast-turn.on')).toHaveCount(0);

    // Force the download path, which every browser has
    await page.evaluate(() => { navigator.canShare = () => false; });
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#share')]);
    expect(download.suggestedFilename()).toBe('mast-focus.png');

    await visible(page, 'end').locator('[data-go="home"]').click();
    await page.click('[data-go="voyages"]');
    await expect(visible(page, 'voyages').locator('h1')).toHaveText('1voyage');
    await expect(page.locator('#voyages-time')).toHaveText('50 min at sea');
    await expect(page.locator('#sea .ship')).toHaveCount(1);
    await visible(page, 'voyages').locator('[data-go="home"]').click();
    await expect(visible(page, 'home')).toBeVisible();
    expect(errors).toEqual([]);
});

test('a session that ended while the page was closed still counts', async ({ page }) => {
    await openApp(page);
    await tieUp(page);
    await page.goto('about:blank');
    await page.clock.fastForward(3 * 60 * 60 * 1000);
    await page.goto('/');
    await expect(page.locator('#end-title')).toHaveText('You made it through!');
    await expect(page.locator('#end-body')).toContainText('25 minutes');
});

test('letting go early does not tie you', async ({ page }) => {
    await openApp(page);
    await holdFor(page, page.locator('#tie .hold'), 3);
    await expect(page.locator('#tie .hold')).toHaveText('Tie me up!');
    await expect(visible(page, 'home')).toBeVisible();
    await expect(page.locator('.mast-turn.on')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('mast_focus_session'))).toBeNull();
});

test('leaving early takes a wait, and the exit closes again', async ({ page }) => {
    await openApp(page);
    await tieUp(page);
    await page.click('#untie');
    await expect(page.locator('#leave')).toBeHidden();
    await page.clock.runFor(58 * 1000);
    await expect(page.locator('#leave')).toBeHidden();
    await page.clock.runFor(3 * 1000);
    await expect(page.locator('#leave')).toBeVisible();
    await page.clock.runFor(61 * 1000);
    await expect(visible(page, 'tied')).toBeVisible();

    await page.click('#untie');
    await expect(page.locator('#beg-status')).toContainText('02:00');
    await page.clock.runFor(90 * 1000);
    await expect(page.locator('#leave')).toBeHidden();
    await page.reload(); // a reload is no shortcut
    await page.click('#untie');
    await expect(page.locator('#leave')).toBeHidden();
    await page.clock.runFor(31 * 1000);
    await page.click('#leave');
    await expect(page.locator('#end-title')).toHaveText('Untied early.');
    await expect(page.locator('#share')).toBeHidden();
});

test('voyages: an empty sea, and a full one', async ({ page }) => {
    const errors = await openApp(page);
    await page.click('[data-go="voyages"]');
    await expect(page.locator('#voyages-title')).toHaveText('No voyages yet');
    await page.evaluate(() => localStorage.setItem('mast_focus_log', JSON.stringify(Array.from({ length: 40 }, (_, i) =>
        ({ id: String(i), status: i % 4 ? 'finished' : 'released', minutes: 5 + i * 3, startedAt: 0, endedAt: 1, pulls: [] })))));
    await page.reload();
    await page.click('[data-go="voyages"]');
    await expect(page.locator('#voyages-number')).toHaveText('30');
    await expect(page.locator('#sea .ship')).toHaveCount(18);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
});

test('ships: earn coins, buy one, and sail it', async ({ page }) => {
    const errors = await openApp(page);
    await page.evaluate(() => localStorage.setItem('mast_focus_log', JSON.stringify([1, 2].map((i) =>
        ({ id: String(i), status: 'finished', minutes: 60, startedAt: 0, endedAt: 1, pulls: [] })))));
    await page.click('[data-go="voyages"]');
    await page.click('[data-go="ships"]');
    const action = page.locator('#ships-action');
    await expect(page.locator('#ships-coins')).toHaveText('120 coins');
    await expect(page.locator('#ships-title')).toHaveText('Fishing boat');
    await expect(action).toBeDisabled();

    await page.click('[aria-label="Clipper"]');
    await expect(action).toHaveText('1680 coins to go');
    await expect(action).toBeDisabled();
    await page.click('[aria-label="Arab dhow"]');
    await expect(action).toHaveText('Buy for 100 coins');
    await action.click();
    await expect(action).toHaveText('Your ship');
    await expect(page.locator('#ships-coins')).toHaveText('20 coins');
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);

    await page.reload();
    await tieUp(page);
    await page.clock.fastForward(25 * 60 * 1000);
    await expect(page.locator('#end-title')).toHaveText('You made it through!');
    const log = await page.evaluate(() => JSON.parse(localStorage.getItem('mast_focus_log')));
    expect(log.map((v) => v.ship)).toEqual([undefined, undefined, 'dhow']);
    expect(errors).toEqual([]);
});

test('the iPhone link counts a pull during a session, and otherwise opens the dial', async ({ page }) => {
    await openApp(page, '/?pulled');
    await expect(visible(page, 'home')).toBeVisible();
    await tieUp(page);
    await page.goto('/?pulled');
    await expect(visible(page, 'tied')).toBeVisible();
    expect(new URL(page.url()).search).toBe('');
    await page.clock.fastForward(25 * 60 * 1000);
    await expect(page.locator('#end-body')).toHaveText('25 minutes, 25 coins. Voyage number 1. You got pulled 1 time and came back.');
});

test('nothing overflows sideways, on any page', async ({ page }) => {
    await page.goto('/');
    for (const url of ['/', '/iphone.html', '/privacy.html']) {
        await page.goto(url);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), url).toBeLessThanOrEqual(0);
    }
});

test('the main screen fits without scrolling', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.dial')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
});

test('it works offline after the first visit', async ({ page, context }) => {
    await page.goto('/');
    await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
        if (!navigator.serviceWorker.controller) await new Promise((r) => { navigator.serviceWorker.oncontrollerchange = r; });
    });
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('[data-screen="home"] h1')).toHaveText('Tie me to the mast for');
    await expect(page.locator('.mast-turn').first()).toBeAttached();
});

test('it makes no requests to other hosts', async ({ page }) => {
    const hosts = new Set();
    page.on('request', (r) => { if (r.url().startsWith('http')) hosts.add(new URL(r.url()).host); });
    await page.goto('/');
    await page.goto('/privacy.html');
    expect([...hosts]).toEqual(['localhost:4173']);
});
