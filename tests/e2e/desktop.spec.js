const { test, expect } = require('@playwright/test');

test('a computer shows the way to the phone, not the app', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.desktop')).toBeVisible();
    await expect(page.locator('.desktop img')).toHaveJSProperty('complete', true);
    expect(await page.locator('.desktop img').evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(page.locator('main')).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
});
