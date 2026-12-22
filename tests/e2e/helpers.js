const { expect } = require('@playwright/test');

const visible = (page, screen) => page.locator(`[data-screen="${screen}"]`);

// Opens the app with a clock that only the test moves, and fails the test on any page error
async function openApp(page, path = '/') {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.clock.install({ time: new Date('2026-12-21T11:59:00') });
    await page.goto(path);
    await page.clock.pauseAt(new Date('2026-12-21T12:00:00'));
    return errors;
}

async function holdFor(page, button, seconds) {
    await button.focus();
    await page.keyboard.down('Enter');
    for (let i = 0; i < seconds; i++) await page.clock.runFor(1000);
    await page.keyboard.up('Enter');
}

async function tieUp(page) {
    await holdFor(page, page.locator('#tie .hold'), 5);
    await expect(visible(page, 'tied')).toBeVisible();
}

// Presses the dial at one number of minutes and drags it through others, along the ring
async function dragDial(page, stops) {
    await page.locator('.dial').scrollIntoViewIfNeeded();
    const box = await page.locator('.dial').boundingBox();
    const at = (minutes) => {
        const angle = minutes / 120 * 2 * Math.PI;
        const radius = box.width * 104 / 240;
        return [box.x + box.width / 2 + radius * Math.sin(angle), box.y + box.height / 2 - radius * Math.cos(angle)];
    };
    await page.mouse.move(...at(stops[0]));
    await page.mouse.down();
    for (let i = 1; i < stops.length; i++) {
        for (let step = 1; step <= 12; step++) await page.mouse.move(...at(stops[i - 1] + (stops[i] - stops[i - 1]) * step / 12));
    }
    await page.mouse.up();
}

module.exports = { visible, openApp, holdFor, tieUp, dragDial };
