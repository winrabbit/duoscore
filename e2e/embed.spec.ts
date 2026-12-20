import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const embedBundle = fileURLToPath(new URL('../packages/embed/dist/duoscore.min.js', import.meta.url));

test.describe('@duoscore/embed zero-build integration', () => {
  test('mounts from a blank page inside Shadow DOM and isolates host styles', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.setContent(`<!doctype html>
      <html>
        <head>
          <style>
            button { background: rgb(255, 0, 0) !important; color: rgb(255, 255, 0) !important; }
            duoscore-editor { display: block; width: 720px; }
          </style>
        </head>
        <body>
          <duoscore-editor id="editor" lang="en" theme="light" view="jianpu"></duoscore-editor>
        </body>
      </html>`);
    await page.addScriptTag({ path: embedBundle });
    await page.waitForFunction(
      () => !!document.querySelector('duoscore-editor')?.shadowRoot?.querySelector('.ds-root'),
    );

    const initial = await page.evaluate(() => {
      const el = document.querySelector('duoscore-editor') as HTMLElement & {
        getScore(): { tracks: { notes: unknown[] }[] } | null;
      };
      return { hasShadow: !!el.shadowRoot, editor: !!el.shadowRoot?.querySelector('.ds-root'), score: el.getScore() };
    });
    expect(initial.hasShadow).toBe(true);
    expect(initial.editor).toBe(true);
    expect(initial.score?.tracks[0].notes).toHaveLength(0);

    // Load a score via the element API
    await page.evaluate(() => {
      const el = document.querySelector('duoscore-editor') as HTMLElement & {
        loadScore(score: unknown): void;
        getEditor(): { focusScore(): void } | null;
      };
      el.loadScore({
        key: 0,
        timeSignature: [4, 4],
        tempo: 120,
        tracks: [
          {
            name: 'Melody',
            notes: [
              { pitch: 60, duration: 1 },
              { pitch: 62, duration: 1 },
              { pitch: 64, duration: 1 },
            ],
          },
        ],
      });
    });
    await expect(page.locator('duoscore-editor [data-note-index]')).toHaveCount(3);

    // Host button styles must not leak into the shadow tree
    const playBackground = await page.evaluate(() => {
      const root = document.querySelector('duoscore-editor')?.shadowRoot;
      const btn = root?.querySelector('[data-action="play"]') as HTMLElement | null;
      return btn ? getComputedStyle(btn).backgroundColor : null;
    });
    expect(playBackground).not.toBe('rgb(255, 0, 0)');

    // Host brand colour overrides flow through inherited CSS custom properties
    await page.evaluate(() => {
      const host = document.querySelector('duoscore-editor') as HTMLElement;
      host.style.setProperty('--duoscore-accent', '#123456');
    });
    // Wait for the button's background transition to settle
    await page.waitForTimeout(250);
    const brandBackground = await page.evaluate(() => {
      const host = document.querySelector('duoscore-editor') as HTMLElement;
      const btn = host.shadowRoot?.querySelector('[data-action="play"]') as HTMLElement | null;
      return btn ? getComputedStyle(btn).backgroundColor : null;
    });
    expect(brandBackground).toBe('rgb(18, 52, 86)');
    await page.evaluate(() => {
      (document.querySelector('duoscore-editor') as HTMLElement).style.removeProperty('--duoscore-accent');
    });

    // Keyboard input works inside the element (click the last note to place the cursor after it)
    await page.locator('duoscore-editor [data-note-index="2"] .ds-note-hit').click();
    await page.keyboard.press('5');
    await expect(page.locator('duoscore-editor [data-note-index]')).toHaveCount(4);
    const pitches = await page.evaluate(() => {
      const el = document.querySelector('duoscore-editor') as HTMLElement & {
        getScore(): { tracks: { notes: { pitch: number }[] }[] };
      };
      return el.getScore().tracks[0].notes.map((n) => n.pitch);
    });
    expect(pitches).toEqual([60, 62, 64, 67]);

    // Loop API + readonly mode
    await page.evaluate(() => {
      const el = document.querySelector('duoscore-editor') as HTMLElement & {
        setLoopRange(a: number, b: number): void;
        setReadonly(v: boolean): void;
      };
      el.setLoopRange(1, 3);
      el.setReadonly(true);
    });
    await expect(page.locator('duoscore-editor .ds-note-group.is-selected')).toHaveCount(2);
    await expect(page.locator('duoscore-editor [data-action="key"]')).toHaveCount(0);
    await expect(page.locator('duoscore-editor [data-action="play"]')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('supports shadow="false" light DOM fallback', async ({ page }) => {
    await page.setContent(
      '<!doctype html><html><body><duoscore-editor shadow="false" lang="en" theme="light"></duoscore-editor></body></html>',
    );
    await page.addScriptTag({ path: embedBundle });
    await page.waitForFunction(() => !!document.querySelector('duoscore-editor .ds-root'));
    const info = await page.evaluate(() => {
      const el = document.querySelector('duoscore-editor') as HTMLElement;
      return {
        shadow: el.shadowRoot,
        root: !!el.querySelector('.ds-root'),
        style: !!document.getElementById('duoscore-editor-style'),
        classes: Array.from(el.querySelectorAll('.ds-root *')).every(
          (node) =>
            !node.className || typeof node.className !== 'string' || !node.className.trim() || node.closest('.ds-root'),
        ),
      };
    });
    expect(info.shadow).toBeNull();
    expect(info.root).toBe(true);
    expect(info.style).toBe(true);
    expect(info.classes).toBe(true);
  });
});
