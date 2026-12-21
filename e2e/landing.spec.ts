import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const DEMO_KEY = 'duoscore.landing.demo.v1';

test.describe('landing page', () => {
  test('renders hero, dual-view specimen and live editor without overflow', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    await expect(page.locator('h1')).toContainText('One score.');
    await expect(page.locator('h1')).toContainText('Two notations.');
    const editorPackage = JSON.parse(
      await readFile(new URL('../packages/editor/package.json', import.meta.url), 'utf8'),
    ) as { version: string };
    await expect(page.locator('.brand-version')).toHaveText(`v${editorPackage.version}`);
    await expect(page.locator('.feature-card')).toHaveCount(13);
    await expect(page.locator('.feature-link')).toHaveAttribute('href', /\/marketplace\/?$/);
    await expect(page.locator('.demo-editor .ds-root')).toBeVisible();
    await expect(page.locator('.demo-editor [data-note-index]')).toHaveCount(30);
    // The score title sits clearly below the editor toolbar with generous top whitespace
    const titleGap = await page.evaluate(() => {
      const toolbar = document.querySelector('.demo-editor .ds-toolbar')?.getBoundingClientRect();
      const title = document.querySelector('.demo-editor .ds-title')?.getBoundingClientRect();
      return toolbar && title ? title.top - toolbar.bottom : -1;
    });
    expect(titleGap).toBeGreaterThanOrEqual(28);
    // Focusing the score surface never shows a blue focus outline
    await page.locator('.demo-editor .ds-score').focus();
    const scoreOutline = await page.evaluate(() => {
      const el = document.querySelector('.demo-editor .ds-score') as HTMLElement;
      const style = getComputedStyle(el);
      return { outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth, boxShadow: style.boxShadow };
    });
    expect(scoreOutline.outlineStyle).toBe('none');
    expect(scoreOutline.boxShadow).toBe('none');
    // Specimen shows both views rendered from the same data model, staff notation first
    await expect(page.locator('.specimen-card')).toHaveCount(2);
    await expect(page.locator('.specimen-card').nth(0).locator('.ds-notehead')).toHaveCount(8);
    await expect(page.locator('.specimen-card').nth(1).locator('.ds-digit')).toHaveCount(8);
    // Toolbar view switch also lists staff before jianpu
    const viewButtons = page.locator('.demo-editor .ds-segmented .ds-seg-btn');
    await expect(viewButtons.nth(0)).toHaveAttribute('data-action', 'view-staff');
    await expect(viewButtons.nth(1)).toHaveAttribute('data-action', 'view-jianpu');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test('is usable at a 375px mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.demo-editor .ds-root')).toBeVisible();
    await expect(page.locator('.demo-editor [data-note-index]')).toHaveCount(30);
    const metrics = await page.evaluate(() => {
      const root = document.querySelector('.demo-editor .ds-root') as HTMLElement;
      const toolbar = document.querySelector('.demo-editor .ds-toolbar') as HTMLElement;
      return {
        pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        rootOverflow: root.scrollWidth - root.clientWidth,
        toolbarOverflow: toolbar.scrollWidth - toolbar.clientWidth,
        navLinksHidden: getComputedStyle(document.querySelector('.nav-links') as HTMLElement).display === 'none',
        playVisible: !!document.querySelector('.demo-editor [data-action="play"]'),
        viewVisible: !!document.querySelector('.demo-editor [data-action="view-staff"]'),
        langVisible: !!document.querySelector('.demo-editor [data-action="lang"]'),
      };
    });
    expect(metrics.pageOverflow).toBeLessThanOrEqual(0);
    expect(metrics.rootOverflow).toBeLessThanOrEqual(0);
    expect(metrics.toolbarOverflow).toBeLessThanOrEqual(0);
    expect(metrics.navLinksHidden).toBe(true);
    expect(metrics.playVisible).toBe(true);
    expect(metrics.viewVisible).toBe(true);
    expect(metrics.langVisible).toBe(true);
  });

  test('zooms the score content from toolbar controls and remembers the preference', async ({ page }) => {
    await page.goto('/');
    const score = page.locator('.demo-editor .ds-score');
    const root = page.locator('.demo-editor .ds-root');
    await expect(root).toHaveAttribute('data-zoom', '100');
    const before = await score.boundingBox();
    const beforeSvg = await score.locator('svg').boundingBox();
    expect(before && beforeSvg).toBeTruthy();

    await page.locator('.demo-editor [data-action="zoom-in"]').click();
    await expect(root).toHaveAttribute('data-zoom', '125');
    await expect(page.locator('.demo-editor [data-action="zoom"]')).toHaveValue('1.25');
    const after = await score.boundingBox();
    const afterSvg = await score.locator('svg').boundingBox();
    expect(after && afterSvg).toBeTruthy();
    expect(after!.width).toBeGreaterThan(before!.width * 1.2);
    expect(afterSvg!.width).toBeGreaterThan(beforeSvg!.width * 1.2);
    expect(afterSvg!.height).toBeGreaterThan(beforeSvg!.height * 1.2);

    await page.reload();
    await expect(page.locator('.demo-editor .ds-root')).toHaveAttribute('data-zoom', '125');
    await page.locator('.demo-editor [data-action="zoom"]').selectOption('1');
    await expect(page.locator('.demo-editor .ds-root')).toHaveAttribute('data-zoom', '100');
  });

  test('defaults to staff view and remembers a jianpu selection for the next visit', async ({ page }) => {
    await page.goto('/');
    // Default: staff notation
    await expect(page.locator('.demo-editor .ds-notehead').first()).toBeVisible();
    await expect(page.locator('.demo-editor [data-action="view-staff"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.demo-editor .ds-digit')).toHaveCount(0);

    // User selects jianpu -> stored
    await page.locator('.demo-editor [data-action="view-jianpu"]').click();
    await expect(page.locator('.demo-editor .ds-digit').first()).toBeVisible();
    await expect(page.locator('.demo-editor [data-action="view-jianpu"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => localStorage.getItem('duoscore.view'))).toBe('jianpu');

    // Next visit opens directly in jianpu
    await page.reload();
    await expect(page.locator('.demo-editor .ds-digit').first()).toBeVisible();
    await expect(page.locator('.demo-editor .ds-notehead')).toHaveCount(0);
    await expect(page.locator('.demo-editor [data-action="view-jianpu"]')).toHaveAttribute('aria-pressed', 'true');

    // Selecting staff again is remembered as well
    await page.locator('.demo-editor [data-action="view-staff"]').click();
    expect(await page.evaluate(() => localStorage.getItem('duoscore.view'))).toBe('staff');
    await page.reload();
    await expect(page.locator('.demo-editor .ds-notehead').first()).toBeVisible();
    await expect(page.locator('.demo-editor .ds-digit')).toHaveCount(0);
  });

  test('can switch between multiple demo songs including Jingle Bells', async ({ page }) => {
    await page.goto('/');
    const songSelect = page.locator('[data-demo-song]');
    await expect(songSelect).toHaveValue('ode-to-joy');

    await songSelect.selectOption('jingle-bells');
    await expect(page.locator('.demo-editor [data-action="title"]')).toHaveValue('Jingle Bells');
    await expect(page.locator('.demo-editor .ds-title')).toHaveText('Jingle Bells');
    await expect(page.locator('.demo-editor .ds-composer')).toHaveText('James Lord Pierpont');
    await expect(page.locator('.demo-editor [data-note-index]')).toHaveCount(49);
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), DEMO_KEY);
    expect(stored.title).toBe('Jingle Bells');
    expect(stored.tracks[0].notes).toHaveLength(49);

    // Selection persists across reloads
    await page.reload();
    await expect(page.locator('[data-demo-song]')).toHaveValue('jingle-bells');
    await expect(page.locator('.demo-editor .ds-title')).toHaveText('Jingle Bells');
    await expect(page.locator('.demo-editor [data-note-index]')).toHaveCount(49);

    // Another demo song can be chosen, and Reset sample reloads the currently selected song
    await page.locator('[data-demo-song]').selectOption('twinkle');
    await expect(page.locator('.demo-editor .ds-title')).toHaveText('Twinkle, Twinkle, Little Star');
    await expect(page.locator('.demo-editor [data-note-index]')).toHaveCount(42);
    await page.locator('.demo-editor [data-action="title"]').fill('Changed');
    await page.getByRole('button', { name: 'Reset sample' }).click();
    await expect(page.locator('.demo-editor .ds-title')).toHaveText('Twinkle, Twinkle, Little Star');
    await expect(page.locator('.demo-editor [data-note-index]')).toHaveCount(42);
  });

  test('supports multi-selecting notes and copying/pasting them', async ({ page }) => {
    await page.goto('/');
    const hit = (index: number) => page.locator(`.demo-editor [data-note-index="${index}"] .ds-note-hit`);
    await hit(0).scrollIntoViewIfNeeded();

    // Shift-click selects a contiguous range of 3 notes
    await hit(0).click();
    await hit(2).click({ modifiers: ['Shift'] });
    await expect(page.locator('.demo-editor .ds-note-group.is-selected')).toHaveCount(3);
    await expect(page.locator('.demo-editor .ds-hints-meta')).toHaveText('Looping notes 1–3');

    // Toolbar copy + click destination + paste inserts all selected notes
    await page.locator('.demo-editor [data-action="copy"]').click();
    await expect(page.locator('.demo-editor .ds-live')).toHaveText('Copied 3 notes');
    await hit(3).click();
    await page.locator('.demo-editor [data-action="paste"]').click();
    await expect(page.locator('.demo-editor [data-note-index]')).toHaveCount(33);
    await expect(page.locator('.demo-editor .ds-live')).toHaveText('Pasted 3 notes');
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), DEMO_KEY);
    expect(stored.tracks[0].notes).toHaveLength(33);

    // Ctrl/Cmd-click toggles individual notes (non-contiguous multi-select)
    const modifier = process.platform === 'darwin' ? 'Meta' : 'Control';
    await hit(0).click();
    await hit(2).click({ modifiers: [modifier] });
    await expect(page.locator('.demo-editor .ds-note-group.is-selected')).toHaveCount(2);
    await expect(page.locator('.demo-editor .ds-hints-meta')).toHaveText('2 notes selected');
    await expect(page.locator('.demo-editor [data-action="loop"]')).toBeDisabled();

    // Deleting the non-contiguous selection removes exactly those notes; undo restores
    await page.locator('.demo-editor [data-action="delete"]').click();
    await expect(page.locator('.demo-editor [data-note-index]')).toHaveCount(31);
    await page.locator('.demo-editor .ds-score').focus();
    await page.keyboard.press(`${modifier}+z`);
    await expect(page.locator('.demo-editor [data-note-index]')).toHaveCount(33);
  });

  test('supports staff and jianpu keyboard input, lyrics, clear/reset and localStorage persistence', async ({
    page,
  }) => {
    await page.goto('/');
    const inputSelect = page.locator('.demo-editor [data-action="input-method"]');
    await expect(inputSelect).toHaveValue('auto');
    await expect(page.locator('.demo-editor .ds-hints-main')).toContainText('C D E F G A B note');

    // Default staff view follows the staff letter-name input method.
    await page.getByRole('button', { name: 'Clear' }).click();
    const scoreEl = page.locator('.demo-editor .ds-score');
    await scoreEl.focus();
    for (const key of ['c', 'd', 'e', 'f', 'g', 'a', 'b']) await page.keyboard.press(key);
    await expect(page.locator('.demo-editor [data-note-index]')).toHaveCount(7);
    const staffStored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), DEMO_KEY);
    expect(staffStored.tracks[0].notes.map((n: { pitch: number }) => n.pitch)).toEqual([60, 62, 64, 65, 67, 69, 71]);

    // Switching to jianpu view follows with digit input (1–7).
    await page.getByRole('button', { name: 'Clear' }).click();
    await page.locator('.demo-editor [data-action="view-jianpu"]').click();
    await expect(page.locator('.demo-editor .ds-hints-main')).toContainText('1–7 note');
    await scoreEl.focus();
    await page.keyboard.press('3');
    await page.keyboard.press('.');
    await page.keyboard.press('2');
    await page.keyboard.press('0');
    await expect(page.locator('.demo-editor [data-note-index]')).toHaveCount(3);

    let stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), DEMO_KEY);
    expect(stored.tracks[0].notes).toHaveLength(3);
    expect(stored.tracks[0].notes[0].pitch).toBe(64);
    expect(stored.tracks[0].notes[0].duration).toBe(1.5);
    expect(stored.tracks[0].notes[1].pitch).toBe(62);
    expect(stored.tracks[0].notes[2].pitch).toBe(-1);

    // Persistence across reloads (both view and edited notes)
    await page.reload();
    await expect(page.locator('.demo-editor [data-note-index]')).toHaveCount(3);
    stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), DEMO_KEY);
    expect(stored.tracks[0].notes).toHaveLength(3);

    // Lyrics: click a note, press L, type, Enter moves to next note
    await page.locator('.demo-editor [data-note-index="0"] .ds-note-hit').click();
    await page.keyboard.press('l');
    const lyricInput = page.locator('.demo-editor [data-action="lyric"]');
    await expect(lyricInput).toBeFocused();
    await page.keyboard.type('La');
    await expect
      .poll(async () => {
        const score = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), DEMO_KEY);
        return score.tracks[0].notes[0].lyric;
      })
      .toBe('La');
    await page.keyboard.press('Enter');
    await expect(lyricInput).toHaveValue('');
    await expect(page.locator('.demo-editor [data-note-index="1"]')).toHaveClass(/is-active/);

    // Reset sample restores the demo score
    await page.getByRole('button', { name: 'Reset sample' }).click();
    await expect(page.locator('.demo-editor [data-note-index]')).toHaveCount(30);
  });

  test('edits song title and author in the live demo and persists them', async ({ page }) => {
    await page.goto('/');
    const titleInput = page.locator('.demo-editor [data-action="title"]');
    const composerInput = page.locator('.demo-editor [data-action="composer"]');
    await expect(titleInput).toHaveValue('Ode to Joy');
    await expect(composerInput).toHaveValue('Ludwig van Beethoven');

    await titleInput.fill('My Song');
    await composerInput.fill('Me 作曲');
    await composerInput.blur();

    await expect(page.locator('.demo-editor .ds-title')).toHaveText('My Song');
    await expect(page.locator('.demo-editor .ds-composer')).toHaveText('Me 作曲');
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), DEMO_KEY);
    expect(stored.title).toBe('My Song');
    expect(stored.composer).toBe('Me 作曲');

    await page.reload();
    await expect(page.locator('.demo-editor [data-action="title"]')).toHaveValue('My Song');
    await expect(page.locator('.demo-editor [data-action="composer"]')).toHaveValue('Me 作曲');
    await expect(page.locator('.demo-editor .ds-title')).toHaveText('My Song');

    // Clearing a field removes it from the score and header
    await page.locator('.demo-editor [data-action="title"]').fill('');
    await page.locator('.demo-editor [data-action="title"]').blur();
    await expect(page.locator('.demo-editor .ds-title')).toHaveCount(0);
    const cleared = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), DEMO_KEY);
    expect(cleared.title).toBeUndefined();
  });

  test('supports read-only mode in the demo while keeping playback and loop selection', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Read-only' });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');

    // Editing UI is hidden, including metadata, octave and key controls
    await expect(page.locator('.demo-editor [data-action="title"]')).toHaveCount(0);
    await expect(page.locator('.demo-editor [data-action="key"]')).toHaveCount(0);
    await expect(page.locator('.demo-editor [data-action="octave-up"]')).toHaveCount(0);
    await expect(page.locator('.demo-editor [data-action="play"]')).toBeVisible();
    await expect(page.locator('.demo-editor [data-action="export"]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Clear' })).toBeDisabled();

    // Keyboard editing is disabled
    await page.locator('.demo-editor .ds-score').focus();
    await page.keyboard.press('1');
    await expect(page.locator('.demo-editor [data-note-index]')).toHaveCount(30);

    // Drag selection for looping still works
    const note0 = page.locator('.demo-editor [data-note-index="0"] .ds-note-hit');
    const note2 = page.locator('.demo-editor [data-note-index="2"] .ds-note-hit');
    await note0.scrollIntoViewIfNeeded();
    const b0 = await note0.boundingBox();
    const b2 = await note2.boundingBox();
    expect(b0 && b2).toBeTruthy();
    await page.mouse.move(b0!.x + b0!.width / 2, b0!.y + b0!.height / 2);
    await page.mouse.down();
    await page.mouse.move(b2!.x + b2!.width / 2, b2!.y + b2!.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect(page.locator('.demo-editor .ds-note-group.is-selected')).toHaveCount(3);
    await expect(page.locator('.demo-editor .ds-hints-meta')).toHaveText('Looping notes 1–3');

    // Turning read-only off restores editing UI
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.demo-editor [data-action="title"]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Clear' })).toBeEnabled();
  });

  test('exports JSON, MusicXML, MIDI, SVG, PNG and PDF from the demo', async ({ page }) => {
    await page.goto('/');

    const [jsonDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export JSON' }).click(),
    ]);
    expect(jsonDownload.suggestedFilename()).toBe('Ode-to-Joy.json');
    const jsonPath = await jsonDownload.path();
    const jsonContent = JSON.parse(await readFile(jsonPath!, 'utf8'));
    expect(jsonContent.title).toBe('Ode to Joy');
    expect(jsonContent.tracks[0].notes).toHaveLength(30);

    const [xmlDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export MusicXML' }).click(),
    ]);
    expect(xmlDownload.suggestedFilename()).toBe('Ode-to-Joy.musicxml');
    const xmlPath = await xmlDownload.path();
    const xmlContent = await readFile(xmlPath!, 'utf8');
    expect(xmlContent).toContain('<score-partwise version="4.0">');
    expect(xmlContent).toContain('<work-title>Ode to Joy</work-title>');
    expect(xmlContent).toContain('<step>E</step>');

    const [midiDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export MIDI' }).click(),
    ]);
    expect(midiDownload.suggestedFilename()).toBe('Ode-to-Joy.mid');
    const midiPath = await midiDownload.path();
    const midiBytes = await readFile(midiPath!);
    expect(midiBytes.subarray(0, 4).toString('ascii')).toBe('MThd');
    expect(midiBytes.length).toBeGreaterThan(40);

    const [svgDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export SVG' }).click(),
    ]);
    expect(svgDownload.suggestedFilename()).toBe('Ode-to-Joy.svg');
    const svgPath = await svgDownload.path();
    const svgContent = await readFile(svgPath!, 'utf8');
    expect(svgContent).toContain('<svg');
    expect(svgContent).toContain('Ode to Joy');
    expect(svgContent).toContain('ds-view-');

    const [pngDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export PNG' }).click(),
    ]);
    expect(pngDownload.suggestedFilename()).toBe('Ode-to-Joy.png');
    const pngPath = await pngDownload.path();
    const pngBytes = await readFile(pngPath!);
    expect(pngBytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(pngBytes.length).toBeGreaterThan(1000);

    const [pdfDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export PDF' }).click(),
    ]);
    expect(pdfDownload.suggestedFilename()).toBe('Ode-to-Joy.pdf');
    const pdfPath = await pdfDownload.path();
    const pdfBytes = await readFile(pdfPath!);
    expect(pdfBytes.subarray(0, 8).toString('ascii')).toBe('%PDF-1.4');
    expect(pdfBytes.length).toBeGreaterThan(5000);
    expect(pdfBytes.toString('latin1')).toContain('/MediaBox [0 0 595.28 841.89]');
    expect(pdfBytes.toString('latin1')).toContain('/Subtype /Image');
    expect(pdfBytes.subarray(pdfBytes.length - 6).toString('latin1')).toContain('%%EOF');
  });

  test('supports API-provided watermark via URL test hook and can disable it', async ({ page }) => {
    await page.goto('/?song=midu-mountain-song&watermark=Internal%20Draft');
    await expect(page.locator('.demo-editor .ds-watermark')).toBeVisible();
    await expect(page.locator('.demo-editor .ds-watermark-text')).toHaveText('Internal Draft');

    await page.goto('/?song=midu-mountain-song&watermark=Internal%20Draft&watermarkEnabled=false');
    await expect(page.locator('.demo-editor .ds-watermark')).toHaveCount(0);
  });

  test('drags a loop range, plays with synchronized cursor and changes speed', async ({ page }) => {
    await page.goto('/');
    const note0 = page.locator('.demo-editor [data-note-index="0"] .ds-note-hit');
    const note3 = page.locator('.demo-editor [data-note-index="3"] .ds-note-hit');
    await note0.scrollIntoViewIfNeeded();
    await note3.scrollIntoViewIfNeeded();
    const box0 = await note0.boundingBox();
    const box3 = await note3.boundingBox();
    expect(box0 && box3).toBeTruthy();
    await page.mouse.move(box0!.x + box0!.width / 2, box0!.y + box0!.height / 2);
    await page.mouse.down();
    await page.mouse.move(box3!.x + box3!.width / 2, box3!.y + box3!.height / 2, { steps: 6 });
    await page.mouse.up();

    await expect(page.locator('.demo-editor .ds-note-group.is-selected')).toHaveCount(4);
    await expect(page.locator('.demo-editor .ds-hints-meta')).toHaveText('Looping notes 1–4');

    // Change speed to 2x
    const rateSelect = page.locator('.demo-editor [data-action="rate"]');
    await rateSelect.selectOption('2');
    await expect(rateSelect).toHaveValue('2');

    const playButton = page.locator('.demo-editor [data-action="play"]');
    await playButton.click();
    await expect(page.locator('.demo-editor [data-action="play"] .ds-btn-label')).toHaveText('Pause');
    await expect(page.locator('.demo-editor .ds-note-group.is-playing')).toHaveCount(1);

    const firstPlaying = await page.locator('.demo-editor .ds-note-group.is-playing').getAttribute('data-note-index');
    expect(firstPlaying).toBe('0');
    // Loop length is 4 notes * 0.5s at 2x, 96bpm (~0.3125s per quarter) => advance enough to move the cursor
    await page.waitForTimeout(450);
    const laterPlaying = await page.locator('.demo-editor .ds-note-group.is-playing').getAttribute('data-note-index');
    expect(laterPlaying).not.toBeNull();
    expect(laterPlaying).not.toBe(firstPlaying);

    await page.locator('.demo-editor [data-action="stop"]').click();
    await expect(page.locator('.demo-editor .ds-note-group.is-playing')).toHaveCount(0);
    await expect(page.locator('.demo-editor [data-action="play"] .ds-btn-label')).toHaveText('Play');

    // View switching keeps selection + cursor contract
    await page.locator('.demo-editor [data-action="view-staff"]').click();
    await expect(page.locator('.demo-editor .ds-notehead').first()).toBeVisible();
    await expect(page.locator('.demo-editor .ds-note-group.is-selected')).toHaveCount(4);
    await page.locator('.demo-editor [data-action="view-jianpu"]').click();
    await expect(page.locator('.demo-editor .ds-digit').first()).toBeVisible();
  });

  test('auto-detects Chinese locale and remembers manual language/theme switches', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'zh-CN', colorScheme: 'light' });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
    await expect(page.locator('h1')).toContainText('一份乐谱。');
    await expect(page.locator('.demo-editor [data-action="play"] .ds-btn-label')).toHaveText('播放');

    // Theme toggle persists
    await page.locator('.header-actions button.icon-btn').click();
    await expect(page.locator('html')).toHaveAttribute('data-duoscore-theme', 'dark');
    const storedTheme = await page.evaluate(() => localStorage.getItem('duoscore.theme'));
    expect(storedTheme).toBe('dark');

    // Language toggle syncs page + editor and persists
    await page.locator('.header-actions .pill-btn').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1')).toContainText('One score.');
    await expect(page.locator('.demo-editor [data-action="play"] .ds-btn-label')).toHaveText('Play');
    expect(await page.evaluate(() => localStorage.getItem('duoscore.lang'))).toBe('en');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('data-duoscore-theme', 'dark');
    await expect(page.locator('h1')).toContainText('One score.');
    await context.close();
  });

  test('system dark theme applies when no manual preference exists', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'en-US', colorScheme: 'dark' });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-duoscore-theme', 'dark');
    const rootTheme = await page.locator('.demo-editor .ds-root').getAttribute('data-duoscore-theme');
    expect(rootTheme).toBe('dark');
    await context.close();
  });

  test('docs site is reachable from the landing page in English and Chinese', async ({ page }) => {
    await page.goto('/');
    await page.locator('.hero-actions a.btn-ghost').click();
    await expect(page).toHaveURL(/\/docs\/?$/);
    await expect(page.locator('.VPHero .name')).toHaveText('DuoScore');
    await page.goto('/docs/guide/getting-started');
    await expect(page.locator('.vp-doc h1')).toHaveText('Getting started');
    await page.goto('/docs/zh/guide/getting-started');
    await expect(page.locator('.vp-doc h1')).toHaveText('快速开始');
  });

  test('docs site auto-detects Chinese visitors on first visit', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'zh-CN' });
    const page = await context.newPage();
    await page.goto('http://localhost:4174/docs/');
    await expect(page).toHaveURL(/\/docs\/zh\/?$/);
    await expect(page.locator('.VPHero .text')).toContainText('一份乐谱');
    await context.close();
  });
});
