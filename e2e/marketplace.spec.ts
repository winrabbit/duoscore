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
    expect(errors).toEqual([]);
  });
});
