import { expect, test } from '@playwright/test';

test.describe('plugin marketplace', () => {
  test('lists the official ornaments plugin, installs it and renders marks in staff and jianpu', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('http://localhost:4175/');
    const pluginCard = page.locator('[data-plugin-id="duoscore.ornaments"]');
    await expect(pluginCard).toBeVisible();
    await expect(pluginCard).toContainText('Ornaments & Articulations');

    await pluginCard.getByRole('button', { name: /Install & try|安装并试用/ }).click();
    const pluginButton = page.locator('.demo-editor [data-action="ext:duoscore.ornaments:open"]');
    await expect(pluginButton).toBeVisible();
    await expect(pluginButton).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.demo-editor .ds-orn-panel')).toBeVisible();

    // Installed playback-capable plugins expose the Ext. playback toggle.
    const performButton = page.locator('.demo-editor [data-action="perform-extensions"]');
    await expect(performButton).toHaveAttribute('aria-pressed', 'true');
    await performButton.click();
    await expect(performButton).toHaveAttribute('aria-pressed', 'false');
    await performButton.click();
    await expect(performButton).toHaveAttribute('aria-pressed', 'true');

    // The demo preselects the first phrase; adding staccato marks all four notes.
    await page.locator('.demo-editor [data-orn-button="articulation:staccato"]').click();
    await expect(page.locator('.demo-editor .ds-orn-articulation')).toHaveCount(4);
    await page.locator('.demo-editor [data-orn-button="ornament:trill"]').click();
    await expect(page.locator('.demo-editor .ds-orn-ornament')).toHaveCount(4);
    await page.locator('.demo-editor [data-orn-button="slur"]').click();
    await expect(page.locator('.demo-editor .ds-orn-slur')).toBeVisible();

    await page.locator('.demo-editor [data-action="view-jianpu"]').click();
    await expect(page.locator('.demo-editor .ds-view-jianpu')).toBeVisible();
    await expect(page.locator('.demo-editor .ds-orn-articulation')).toHaveCount(4);
    await expect(page.locator('.demo-editor .ds-orn-slur')).toBeVisible();

    // Toolbar toggle hides/shows the plugin panel.
    await pluginButton.click();
    await expect(page.locator('.demo-editor .ds-orn-panel')).toBeHidden();
    await pluginButton.click();
    await expect(page.locator('.demo-editor .ds-orn-panel')).toBeVisible();

    // Uninstall removes the plugin hooks and UI.
    await pluginCard.getByRole('button', { name: /Uninstall|卸载/ }).click();
    await expect(page.locator('.demo-editor [data-action="ext:duoscore.ornaments:open"]')).toHaveCount(0);
    await expect(page.locator('.demo-editor .ds-ornaments-overlay')).toHaveCount(0);
    await expect(page.locator('.demo-editor [data-action="perform-extensions"]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('lists and installs pitch and duration plugins', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('http://localhost:4175/');
    const pitchCard = page.locator('[data-plugin-id="duoscore.pitch"]');
    const durationCard = page.locator('[data-plugin-id="duoscore.duration"]');
    await expect(pitchCard).toBeVisible();
    await expect(durationCard).toBeVisible();

    await pitchCard.getByRole('button', { name: /Install & try|安装并试用/ }).click();
    const pitchButton = page.locator('.demo-editor [data-action="ext:duoscore.pitch:open"]');
    await expect(pitchButton).toBeVisible();
    await pitchButton.click();
    await page.locator('.demo-editor [data-pitch-button="accidental:flat"]').click();
    await expect(page.locator('.demo-editor .ds-accidental')).toHaveCount(4);
    await page.locator('.demo-editor [data-pitch-button="ottava:8va"]').click();
    await expect(page.locator('.demo-editor .ds-pitch-ottava[data-ottava="8va"]')).toBeVisible();
    await page.locator('.demo-editor [data-action="view-jianpu"]').click();
    await expect(page.locator('.demo-editor .ds-accidental')).toHaveCount(4);
    await expect(page.locator('.demo-editor .ds-pitch-ottava[data-ottava="8va"]')).toBeVisible();

    await durationCard.getByRole('button', { name: /Install & try|安装并试用/ }).click();
    const durationButton = page.locator('.demo-editor [data-action="ext:duoscore.duration:open"]');
    await expect(durationButton).toBeVisible();
    await durationButton.click();
    await page.locator('.demo-editor [data-duration-button="fermata"]').click();
    await expect(page.locator('.demo-editor .ds-dur-fermata')).toHaveCount(4);
    await page.locator('.demo-editor [data-duration-button="tremolo:2"]').click();
    await expect(page.locator('.demo-editor .ds-dur-tremolo')).toHaveCount(4);
    expect(errors).toEqual([]);
  });

  test('shares language and theme preferences with the main site via duoscore.lang and duoscore.theme', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem('duoscore.lang', 'zh');
      localStorage.setItem('duoscore.theme', 'dark');
    });
    await page.goto('http://localhost:4175/');
    await expect(page.locator('[data-plugin-id="duoscore.ornaments"]')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-duoscore-theme', 'dark');
    await expect(page.locator('.brand-name')).toContainText('DuoScore 插件市场');
    await expect(page.locator('.roadmap-section .section-title')).toHaveText('路线图');

    // Switching in the marketplace writes the same preference keys used by the main site.
    await page.locator('.header-actions .pill-btn').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    expect(await page.evaluate(() => localStorage.getItem('duoscore.lang'))).toBe('en');
    await page.locator('.header-actions button.icon-btn').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('html')).toHaveAttribute('data-duoscore-theme', 'light');
    expect(await page.evaluate(() => localStorage.getItem('duoscore.theme'))).toBe('light');
    await expect(page.locator('.brand-name')).toContainText('DuoScore Plugins');

    // Storage events from another tab are applied live without reloading.
    await page.evaluate(() => {
      localStorage.setItem('duoscore.lang', 'zh');
      window.dispatchEvent(new StorageEvent('storage', { key: 'duoscore.lang', newValue: 'zh' }));
    });
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
    await page.evaluate(() => {
      localStorage.setItem('duoscore.theme', 'dark');
      window.dispatchEvent(new StorageEvent('storage', { key: 'duoscore.theme', newValue: 'dark' }));
    });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});
