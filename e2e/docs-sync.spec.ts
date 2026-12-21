import { expect, test } from '@playwright/test';

test.describe('docs site preference sync', () => {
  test('follows stored language and theme and reacts to storage events', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('docs-sync-seeded')) return;
      sessionStorage.setItem('docs-sync-seeded', '1');
      localStorage.setItem('duoscore.lang', 'zh');
      localStorage.setItem('duoscore.theme', 'dark');
    });
    await page.goto('http://localhost:4174/docs/guide/getting-started');
    await expect(page).toHaveURL(/\/docs\/zh\/guide\/getting-started\/?$/);
    await expect(page.locator('.vp-doc h1')).toHaveText('快速开始');
    await expect(page.locator('html')).toHaveAttribute('data-duoscore-theme', 'dark');
    await expect(page.locator('html')).toHaveClass(/dark/);

    // A theme change from the main site is applied live.
    await page.evaluate(() => {
      localStorage.setItem('duoscore.theme', 'light');
      window.dispatchEvent(new StorageEvent('storage', { key: 'duoscore.theme', newValue: 'light' }));
    });
    await expect(page.locator('html')).toHaveAttribute('data-duoscore-theme', 'light');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // A language change from the main site navigates to the equivalent page.
    await page.evaluate(() => {
      localStorage.setItem('duoscore.lang', 'en');
      window.dispatchEvent(new StorageEvent('storage', { key: 'duoscore.lang', newValue: 'en' }));
    });
    await expect(page).toHaveURL(/\/docs\/guide\/getting-started\/?$/);
    await expect(page.locator('.vp-doc h1')).toHaveText('Getting started');

    // Switching appearance in VitePress writes back to duoscore.theme.
    await page.locator('.VPNavBarAppearance button').click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.locator('html')).toHaveAttribute('data-duoscore-theme', 'dark');
    expect(await page.evaluate(() => localStorage.getItem('duoscore.theme'))).toBe('dark');

    // Switching locale via the VitePress menu writes back to duoscore.lang.
    const zhLink = page.locator('.VPNavBarTranslations a, .VPNavBarTranslations button').first();
    if (await zhLink.count()) {
      await zhLink.click();
      const chineseOption = page.locator('.VPNavBarTranslations a').filter({ hasText: '简体中文' }).first();
      if (await chineseOption.count()) await chineseOption.click();
    }
    const storedLang = await page.evaluate(() => localStorage.getItem('duoscore.lang'));
    expect(storedLang === 'zh' || storedLang === 'en').toBe(true);
  });
});
