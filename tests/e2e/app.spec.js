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
    await page.click('[data-screen="voyages"] [data-go="ships"]');
    const action = page.locator('#ships-action');
    await expect(page.locator('#ships-coins')).toHaveText('120');
    await expect(page.locator('#ships-title')).toHaveText('Fishing boat');
    await expect(action).toBeDisabled();

    await page.click('[aria-label="Clipper"]');
    await expect(action).toHaveText('1680 coins to go');
    await expect(action).toBeDisabled();
    await page.click('[aria-label="Arab dhow"]');
    await expect(action).toHaveText('Buy for 100 coins');
    await action.click();
    await expect(action).toHaveText('Your ship');
    await expect(page.locator('#ships-coins')).toHaveText('20');
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);

    await page.reload();
    await tieUp(page);
    await page.clock.fastForward(25 * 60 * 1000);
    await expect(page.locator('#end-title')).toHaveText('You made it through!');
    const log = await page.evaluate(() => JSON.parse(localStorage.getItem('mast_focus_log')));
    expect(log.map((v) => v.ship)).toEqual([undefined, undefined, 'dhow']);
    expect(errors).toEqual([]);
});

test('the dial says when it ends, and the first screen how much was done today', async ({ page }) => {
    await openApp(page); // 12:00
    const until = page.locator('.until:visible');
    await expect(until).toHaveText('until 12:25');
    await expect(page.locator('#today')).toBeHidden();
    await dragDial(page, [25, 75]);
    await expect(until).toHaveText('until 13:15');
    await page.clock.runFor(60 * 1000);
    await expect(until).toHaveText('until 13:16'); // it moves while you hesitate
    await tieUp(page);
    await page.clock.runFor(10 * 60 * 1000);
    await expect(until).toHaveText('until 13:16'); // and stays once you are tied
    await page.clock.fastForward(66 * 60 * 1000);
    await visible(page, 'end').locator('[data-go="home"]').click();
    await expect(page.locator('#today')).toHaveText('1 h 15 min focused today');
    await expect(page.locator('#coins')).toHaveAccessibleName('75 coins');
    await expect(page.locator('#coins')).toHaveText('75');
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
    await page.click('#coins'); // the coins open the ships, and Back returns here
    await page.click('#ships-back');
    await expect(visible(page, 'home')).toBeVisible();
    for (const [width, height] of [[320, 568], [375, 812], [393, 659], [393, 852], [430, 932]]) { // the text stays between the mast and the edge
        await page.setViewportSize({ width, height });
        const gaps = await page.evaluate(() => {
            const mast = document.querySelector('.mast').getBoundingClientRect().right;
            return [...document.querySelectorAll('#today, [data-screen="home"] h1')].flatMap((el) => {
                const range = document.createRange();
                range.selectNodeContents(el);
                const box = range.getBoundingClientRect();
                return [box.left - mast, innerWidth - box.right];
            });
        });
        expect(Math.min(...gaps), `${width}x${height}`).toBeGreaterThan(8);
    }
    await page.clock.fastForward(24 * 60 * 60 * 1000);
    await page.reload();
    await expect(page.locator('#today')).toBeHidden();
});

test('holding the button pulls the rope once a second, and letting go stops it', async ({ page }) => {
    await openApp(page);
    await page.evaluate(() => {
        window.sounds = [];
        const { play } = MF.rope;
        MF.rope.play = (ctx, turn) => { const stop = play(ctx, turn); sounds.push(turn); return () => { stop(); sounds.push('stop'); }; };
    });
    await holdFor(page, page.locator('#tie .hold'), 2);
    await expect.poll(() => page.evaluate(() => sounds.at(-1))).toBe('stop');
    await page.evaluate(() => { sounds.length = 0; });
    await tieUp(page);
    expect(await page.evaluate(() => sounds)).toEqual([1, 2, 3, 4, 5]);
});

test('nothing overflows sideways, on any page', async ({ page }) => {
    await page.goto('/');
    for (const url of ['/', '/privacy.html']) {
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
    await expect(page.locator('[data-screen="home"] h1')).toHaveText(/^Tie me to the mast until \d\d:\d\d$/);
    await expect(page.locator('.mast-turn').first()).toBeAttached();
});

test('it makes no requests to other hosts', async ({ page }) => {
    const hosts = new Set();
    page.on('request', (r) => { if (r.url().startsWith('http')) hosts.add(new URL(r.url()).host); });
    await page.goto('/');
    await page.goto('/privacy.html');
    expect([...hosts]).toEqual(['localhost:4173']);
});
