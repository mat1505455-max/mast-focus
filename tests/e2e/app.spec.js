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

test('a full session: choose, tie, survive a reload, finish, share, and see it in the log', async ({ page }) => {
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
    await expect(page.locator('#end-title')).toHaveText('You stayed tied.');
    await expect(page.locator('#end-body')).toHaveText('50 minutes, done.');
    await expect(page.locator('.mast-turn.on')).toHaveCount(0);

    // Force the download path, which every browser has
    await page.evaluate(() => { navigator.canShare = () => false; });
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#share')]);
    expect(download.suggestedFilename()).toBe('mast-focus.png');

    await visible(page, 'end').locator('[data-go="home"]').click();
    await page.click('[data-go="log"]');
    await expect(page.locator('#log-week')).toHaveText('This week: 1 session, 50 minutes.');
    await expect(page.locator('#log-list li')).toContainText('Stayed tied');
    await page.click('#log-clear');
    await expect(page.locator('#log-list li')).toHaveCount(1);
    await page.click('#log-clear');
    await expect(page.locator('#log-list li')).toHaveCount(0);
    await expect(page.locator('#log-week')).toHaveText('Nothing this week yet.');
    await visible(page, 'log').locator('[data-go="home"]').click();
    await expect(visible(page, 'home')).toBeVisible();
    expect(errors).toEqual([]);
});

test('a session that ended while the page was closed still counts', async ({ page }) => {
    await openApp(page);
    await tieUp(page);
    await page.goto('about:blank');
    await page.clock.fastForward(3 * 60 * 60 * 1000);
    await page.goto('/');
    await expect(page.locator('#end-title')).toHaveText('You stayed tied.');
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

test('grounding is available without a session', async ({ page }) => {
    const errors = await openApp(page);
    await page.click('[data-go="anchor"]');
    await holdFor(page, page.locator('#anchor-hold .hold'), 5);
    await expect(page.locator('#task-text')).not.toBeEmpty();
    for (let i = 0; i < 8; i++) await page.click('#task-other');
    // A plain task opens its button after 5 seconds; a guided one has to be run to its end
    while (!await page.locator('.did-it').count()) await page.click('#task-other');
    await expect(page.locator('.did-it')).toBeDisabled();
    await page.clock.runFor(5000);
    await page.click('.did-it');
    await expect(visible(page, 'done')).toBeVisible();
    await visible(page, 'done').locator('[data-go="back"]').click();
    await expect(visible(page, 'home')).toBeVisible();
    expect(errors).toEqual([]);
});

test('the iPhone link counts a pull during a session and opens grounding', async ({ page }) => {
    await openApp(page);
    await tieUp(page);
    await page.goto('/?pulled');
    await expect(visible(page, 'anchor')).toBeVisible();
    expect(new URL(page.url()).search).toBe('');
    await visible(page, 'anchor').locator('[data-go="back"]').click();
    await page.clock.fastForward(25 * 60 * 1000);
    await expect(page.locator('#end-body')).toHaveText('25 minutes, done. You got pulled 1 time and came back.');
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
