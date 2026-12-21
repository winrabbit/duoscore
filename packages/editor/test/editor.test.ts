import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildDemoScore, createDemoScore, createEmptyScore, createNote, degreeFromPitch } from '@duoscore/core';
import {
  DuoScoreEditor,
  type EditorExtension,
  type EditorExtensionApi,
  INPUT_METHOD_STORAGE_KEY,
  INPUT_SOUND_STORAGE_KEY,
  LANG_STORAGE_KEY,
  THEME_STORAGE_KEY,
  VIEW_STORAGE_KEY,
  ZOOM_STORAGE_KEY,
  createEditor,
} from '../src';

function mount(editor: DuoScoreEditor): { scoreEl: HTMLElement; root: HTMLElement } {
  const scoreEl = editor.getPlayer()
    ? (editor as unknown as { scoreEl: HTMLElement }).scoreEl
    : (document.querySelector('.ds-score') as HTMLElement);
  const root = (editor as unknown as { root: HTMLElement }).root;
  return { scoreEl, root };
}

function press(scoreEl: HTMLElement, key: string, init: KeyboardEventInit = {}): void {
  scoreEl.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
}

function clickNote(scoreEl: HTMLElement, index: number, init: PointerEventInit = {}): void {
  const group = scoreEl.querySelector(`[data-note-index="${index}"]`) as Element;
  const options = { bubbles: true, cancelable: true, button: 0, clientX: 5, clientY: 5, ...init };
  group.dispatchEvent(new PointerEvent('pointerdown', options));
  window.dispatchEvent(new PointerEvent('pointerup', options));
}

describe('DuoScoreEditor', () => {
  let containers: HTMLElement[] = [];
  let editors: DuoScoreEditor[] = [];

  function create(
    container: HTMLElement,
    options: Partial<ConstructorParameters<typeof DuoScoreEditor>[0]> = {},
  ): DuoScoreEditor {
    const editor = createEditor({ container, ...options });
    editors.push(editor);
    return editor;
  }

  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = '';
    containers = [];
    editors = [];
    Object.defineProperty(navigator, 'language', { value: 'en-US', configurable: true });
    Object.defineProperty(navigator, 'languages', { value: ['en-US'], configurable: true });
  });

  afterEach(() => {
    for (const editor of editors) editor.destroy();
    for (const container of containers) container.remove();
    delete (document as unknown as { elementFromPoint?: unknown }).elementFromPoint;
    vi.restoreAllMocks();
  });

  function makeContainer(): HTMLElement {
    const div = document.createElement('div');
    document.body.appendChild(div);
    containers.push(div);
    return div;
  }

  it('follows an external playhead and audio element with highlight and scroll', () => {
    const proto = Element.prototype as unknown as { scrollIntoView?: (options?: ScrollIntoViewOptions) => void };
    const originalScroll = proto.scrollIntoView;
    const scrollSpy = vi.fn();
    proto.scrollIntoView = scrollSpy;
    try {
      const container = makeContainer();
      const editor = create(container, {
        score: createEmptyScore({
          tempo: 120,
          tracks: [{ name: 'M', notes: [createNote(60, 1), createNote(62, 1), createNote(64, 1), createNote(65, 1)] }],
        }),
        view: 'jianpu',
      });
      const { scoreEl } = mount(editor);
      const playheads: Array<number | null> = [];
      editor.on('playhead', (index) => playheads.push(index));
      expect(editor.isFollowPlayback()).toBe(true);

      editor.setExternalPlayhead({ beat: 0 });
      expect(scoreEl.querySelector('[data-note-index="0"]')?.classList.contains('is-playing')).toBe(true);
      expect(scrollSpy).toHaveBeenCalled();
      editor.setExternalPlayhead({ beat: 2.5 });
      expect(scoreEl.querySelector('[data-note-index="0"]')?.classList.contains('is-playing')).toBe(false);
      expect(scoreEl.querySelector('[data-note-index="2"]')?.classList.contains('is-playing')).toBe(true);
      editor.setExternalPlayhead({ noteIndex: 3 });
      expect(scoreEl.querySelector('[data-note-index="3"]')?.classList.contains('is-playing')).toBe(true);
      editor.setExternalPlayhead({ seconds: 1 }); // 120 BPM => beat 2 => note 2
      expect(scoreEl.querySelector('[data-note-index="2"]')?.classList.contains('is-playing')).toBe(true);
      editor.setExternalPlayhead({ playing: false });
      expect(scoreEl.querySelectorAll('.ds-note-group.is-playing')).toHaveLength(0);
      expect(playheads.at(-1)).toBeNull();

      editor.setFollowPlayback(false);
      scrollSpy.mockClear();
      editor.setExternalPlayhead({ noteIndex: 0 });
      expect(scrollSpy).not.toHaveBeenCalled();
      expect(editor.isFollowPlayback()).toBe(false);

      const media = document.createElement('audio');
      let paused = false;
      Object.defineProperty(media, 'paused', { get: () => paused, configurable: true });
      Object.defineProperty(media, 'ended', { get: () => false, configurable: true });
      Object.defineProperty(media, 'currentTime', { value: 1, writable: true, configurable: true });
      const cleanup = editor.attachAudioElement(media, { tempo: 120 });
      expect(scoreEl.querySelector('[data-note-index="2"]')?.classList.contains('is-playing')).toBe(true);
      paused = true;
      media.dispatchEvent(new Event('pause'));
      expect(scoreEl.querySelectorAll('.ds-note-group.is-playing')).toHaveLength(0);
      cleanup();
      expect(typeof editor.detachAudioElement).toBe('function');
    } finally {
      if (originalScroll) proto.scrollIntoView = originalScroll;
      else delete proto.scrollIntoView;
    }
  });

  it('lets the grace note degree be chosen from the toolbar select', () => {
    const container = makeContainer();
    const editor = create(container, {
      score: createEmptyScore({
        key: 7,
        timeSignature: [2, 4],
        tracks: [{ name: 'M', notes: [createNote(64, 1), createNote(62, 1)] }],
      }),
      view: 'jianpu',
      lang: 'en',
    });
    const { root, scoreEl } = mount(editor);
    const select = root.querySelector('[data-action="grace-degree"]') as HTMLSelectElement;
    expect(select).toBeTruthy();
    expect(select.disabled).toBe(true);

    clickNote(scoreEl, 0);
    expect(select.disabled).toBe(false);
    expect(select.value).toBe('0');

    select.value = '2';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(editor.getScore().tracks[0].notes[0].grace).toEqual({ pitch: 69 });
    expect(scoreEl.querySelector('.ds-grace-digit')?.textContent).toBe('2');

    select.value = '4';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(editor.getScore().tracks[0].notes[0].grace).toEqual({ pitch: 72 });
    expect(scoreEl.querySelector('.ds-grace-digit')?.textContent).toBe('4');

    select.value = '0';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(editor.getScore().tracks[0].notes[0].grace).toBeUndefined();

    // G adds the last selected degree and toggles it off again.
    press(scoreEl, 'g');
    expect(editor.getScore().tracks[0].notes[0].grace).toEqual({ pitch: 72 });
    press(scoreEl, 'g');
    expect(editor.getScore().tracks[0].notes[0].grace).toBeUndefined();
  });

  it('imports score files and allows import/export to be toggled through the API', async () => {
    const container = makeContainer();
    const editor = create(container, { score: createEmptyScore(), lang: 'en' });
    const { root } = mount(editor);
    expect(editor.isImportEnabled()).toBe(true);
    expect(editor.isExportEnabled()).toBe(true);
    expect(root.querySelector('[data-action="import"]')).toBeTruthy();
    expect(root.querySelector('[data-action="export"]')).toBeTruthy();

    const jsonScore = createEmptyScore({
      title: 'Imported JSON',
      tracks: [{ name: 'M', notes: [createNote(64, 1)] }],
    });
    const jsonFile = new File([JSON.stringify(jsonScore)], 'score.json', { type: 'application/json' });
    await expect(editor.importFile(jsonFile)).resolves.toBe(true);
    expect(editor.getScore().title).toBe('Imported JSON');
    expect(editor.getScore().tracks[0].notes[0].pitch).toBe(64);

    const xml = `<?xml version="1.0"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Melody</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>4</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time></attributes><note><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration><type>quarter</type></note></measure></part></score-partwise>`;
    const xmlFile = new File([xml], 'score.musicxml', { type: 'application/xml' });
    await expect(editor.importFile(xmlFile)).resolves.toBe(true);
    expect(editor.getScore().tracks[0].notes[0].pitch).toBe(64);

    const badFile = new File(['{bad'], 'bad.json', { type: 'application/json' });
    await expect(editor.importFile(badFile)).resolves.toBe(false);
    expect(root.querySelector('[data-role="hints-meta"]')?.textContent).toContain('Import failed');

    editor.setImportEnabled(false);
    expect(editor.isImportEnabled()).toBe(false);
    expect(root.querySelector('[data-action="import"]')).toBeNull();
    await expect(editor.importFile(jsonFile)).resolves.toBe(false);
    editor.setImportEnabled(true);
    expect(root.querySelector('[data-action="import"]')).toBeTruthy();

    editor.setExportEnabled(false);
    expect(editor.isExportEnabled()).toBe(false);
    expect(root.querySelector('[data-action="export"]')).toBeNull();
    editor.setExportEnabled(true);
    expect(root.querySelector('[data-action="export"]')).toBeTruthy();
  });

  it('adds and removes grace notes with the toolbar button and G shortcut', () => {
    const container = makeContainer();
    const editor = create(container, {
      score: createEmptyScore({
        key: 7,
        timeSignature: [2, 4],
        tracks: [{ name: 'M', notes: [createNote(64, 1), createNote(62, 1)] }],
      }),
      view: 'jianpu',
      lang: 'en',
    });
    const { root, scoreEl } = mount(editor);
    const graceBtn = root.querySelector('[data-action="grace"]') as HTMLButtonElement;
    expect(graceBtn).toBeTruthy();
    expect(graceBtn.disabled).toBe(true);

    clickNote(scoreEl, 0);
    expect(graceBtn.disabled).toBe(false);
    graceBtn.click();
    expect(editor.getScore().tracks[0].notes[0].grace).toEqual({ pitch: 67 });
    expect(graceBtn.getAttribute('aria-pressed')).toBe('true');
    expect(scoreEl.querySelector('.ds-grace-digit')).toBeTruthy();

    press(scoreEl, 'g');
    expect(editor.getScore().tracks[0].notes[0].grace).toBeUndefined();
    expect(scoreEl.querySelector('.ds-grace-digit')).toBeNull();
    press(scoreEl, 'g');
    expect(editor.getScore().tracks[0].notes[0].grace).toEqual({ pitch: 67 });

    press(scoreEl, 'z', { ctrlKey: true });
    expect(editor.getScore().tracks[0].notes[0].grace).toBeUndefined();
    press(scoreEl, 'z', { ctrlKey: true, shiftKey: true });
    expect(editor.getScore().tracks[0].notes[0].grace).toEqual({ pitch: 67 });

    editor.setReadonly(true);
    expect(root.querySelector('[data-action="grace"]')).toBeNull();
  });

  it('supports staff letter-name input and input method switching', () => {
    const container = makeContainer();
    const editor = create(container, { score: createEmptyScore(), lang: 'en' });
    const { root, scoreEl } = mount(editor);
    const inputSelect = () => root.querySelector('[data-action="input-method"]') as HTMLSelectElement;
    expect(inputSelect()).toBeTruthy();
    expect(inputSelect().value).toBe('auto');
    expect(editor.getInputMethodSetting()).toBe('auto');
    expect(editor.getInputMethod()).toBe('staff'); // auto follows the default staff view
    expect(root.getAttribute('data-input-method')).toBe('staff');
    expect(root.querySelector('[data-role="hints-main"]')?.textContent).toContain('C D E F G A B note');

    editor.focusScore();
    press(scoreEl, 'c');
    expect(editor.getScore().tracks[0].notes[0].pitch).toBe(60);
    press(scoreEl, '#');
    expect(editor.getScore().tracks[0].notes[0].pitch).toBe(61);
    expect(scoreEl.querySelector('[data-note-index="0"] .ds-accidental')?.textContent).toBe('#');
    press(scoreEl, '#');
    expect(editor.getScore().tracks[0].notes[0].pitch).toBe(60);
    press(scoreEl, 'd');
    press(scoreEl, 'e');
    press(scoreEl, 'f');
    press(scoreEl, 'g');
    press(scoreEl, 'a');
    press(scoreEl, 'b');
    expect(editor.getScore().tracks[0].notes.map((n) => n.pitch)).toEqual([60, 62, 64, 65, 67, 69, 71]);
    // Plain G inserts a G note; Shift+G toggles the grace note in staff input mode.
    expect(editor.getScore().tracks[0].notes[4].grace).toBeUndefined();
    press(scoreEl, 'g', { shiftKey: true });
    expect(editor.getScore().tracks[0].notes[6].grace).toBeTruthy();
    press(scoreEl, 'z', { ctrlKey: true });
    expect(editor.getScore().tracks[0].notes[6].grace).toBeUndefined();

    // Staff octave is scientific pitch (C4 = 60) and arrows adjust the next input octave at cursor 0.
    editor.loadScore(createEmptyScore());
    editor.focusScore();
    press(scoreEl, 'ArrowUp');
    press(scoreEl, 'c');
    expect(editor.getScore().tracks[0].notes[0].pitch).toBe(72);
    editor.loadScore(createEmptyScore());
    editor.focusScore();
    press(scoreEl, 'ArrowDown');
    press(scoreEl, 'c');
    expect(editor.getScore().tracks[0].notes[0].pitch).toBe(48);
    editor.loadScore(createEmptyScore());
    editor.focusScore();
    press(scoreEl, '0');
    expect(editor.getScore().tracks[0].notes[0].pitch).toBe(-1);

    // Manual switch to jianpu input works even while the view stays staff.
    let select = inputSelect();
    select.value = 'jianpu';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(editor.getInputMethod()).toBe('jianpu');
    expect(editor.getInputMethodSetting()).toBe('jianpu');
    expect(localStorage.getItem(INPUT_METHOD_STORAGE_KEY)).toBe('jianpu');
    expect(root.getAttribute('data-input-method')).toBe('jianpu');
    expect(root.querySelector('[data-role="hints-main"]')?.textContent).toContain('1–7 note');
    press(scoreEl, '1');
    press(scoreEl, '2');
    expect(editor.getScore().tracks[0].notes.map((n) => n.pitch)).toEqual([-1, 60, 62]);

    // Auto follows the view; staff override remains effective across views.
    select = inputSelect();
    select.value = 'auto';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(editor.getInputMethod()).toBe('staff');
    editor.setView('jianpu');
    expect(editor.getInputMethod()).toBe('jianpu');
    expect(root.querySelector('[data-role="hints-main"]')?.textContent).toContain('1–7 note');
    editor.setView('staff');
    expect(editor.getInputMethod()).toBe('staff');
    editor.setInputMethod('jianpu');
    editor.setView('jianpu');
    expect(editor.getInputMethod()).toBe('jianpu');
    editor.setInputMethod('staff');
    expect(editor.getInputMethod()).toBe('staff');
    expect(root.getAttribute('data-input-method')).toBe('staff');

    // A persisted manual choice is restored when the editor starts with inputMethod auto.
    localStorage.setItem(INPUT_METHOD_STORAGE_KEY, 'staff');
    const container2 = makeContainer();
    const editor2 = create(container2, { score: createEmptyScore(), view: 'jianpu', lang: 'en' });
    expect(editor2.getInputMethodSetting()).toBe('staff');
    expect(editor2.getInputMethod()).toBe('staff');
  });

  it('plays an optional preview sound when entering or repitching notes', () => {
    const container = makeContainer();
    const editor = create(container, { score: createEmptyScore(), inputMethod: 'jianpu', lang: 'en' });
    const { root, scoreEl } = mount(editor);
    const preview = vi.spyOn(editor.getPlayer(), 'previewNote');
    const soundBtn = root.querySelector('[data-action="input-sound"]') as HTMLButtonElement;
    expect(soundBtn).toBeTruthy();
    expect(soundBtn.getAttribute('aria-pressed')).toBe('true');
    expect(editor.isInputSoundEnabled()).toBe(true);

    editor.focusScore();
    press(scoreEl, '1');
    expect(preview).toHaveBeenLastCalledWith(60, expect.any(Number));
    const callsAfterInsert = preview.mock.calls.length;
    press(scoreEl, '0');
    expect(preview).toHaveBeenCalledTimes(callsAfterInsert); // rests stay silent
    press(scoreEl, 'ArrowLeft'); // active note 0 (C4)
    press(scoreEl, '#');
    expect(preview).toHaveBeenLastCalledWith(61, expect.any(Number));
    press(scoreEl, 'ArrowUp');
    expect(preview).toHaveBeenLastCalledWith(73, expect.any(Number));

    // Toolbar toggle mutes input feedback and persists the choice.
    const callsBeforeMute = preview.mock.calls.length;
    soundBtn.click();
    expect(editor.isInputSoundEnabled()).toBe(false);
    expect(soundBtn.getAttribute('aria-pressed')).toBe('false');
    expect(localStorage.getItem(INPUT_SOUND_STORAGE_KEY)).toBe('false');
    press(scoreEl, '3');
    expect(preview).toHaveBeenCalledTimes(callsBeforeMute);

    // API re-enables it; a stored preference applies to new editors.
    editor.setInputSound(true);
    expect(editor.isInputSoundEnabled()).toBe(true);
    editor.setInputSound(false, { persist: true });
    const container2 = makeContainer();
    const editor2 = create(container2, { score: createEmptyScore(), inputSound: undefined });
    expect(editor2.isInputSoundEnabled()).toBe(false);
    const container3 = makeContainer();
    const editor3 = create(container3, { score: createEmptyScore(), inputSound: true });
    expect(editor3.isInputSoundEnabled()).toBe(true);
  });

  it('toggles sharp accidentals with the toolbar button and # shortcut', () => {
    const container = makeContainer();
    const editor = create(container, {
      score: createEmptyScore(),
      view: 'jianpu',
      lang: 'en',
    });
    const { root, scoreEl } = mount(editor);
    const sharpBtn = root.querySelector('[data-action="sharp"]') as HTMLButtonElement;
    expect(sharpBtn).toBeTruthy();
    expect(sharpBtn.textContent).toContain('Sharp');
    expect(sharpBtn.disabled).toBe(true);
    expect(root.querySelector('[data-role="hints-main"]')?.textContent).toContain('# sharp');

    editor.focusScore();
    press(scoreEl, '4'); // F4 (degree 4 in 1=C)
    expect(editor.getScore().tracks[0].notes[0].pitch).toBe(65);
    expect(sharpBtn.disabled).toBe(false);
    expect(sharpBtn.getAttribute('aria-pressed')).toBe('false');

    // Pressing # raises degree 4 to #4 and renders the accidental.
    press(scoreEl, '#');
    expect(editor.getScore().tracks[0].notes[0].pitch).toBe(66);
    expect(sharpBtn.getAttribute('aria-pressed')).toBe('true');
    expect(scoreEl.querySelector('[data-note-index="0"] .ds-digit')?.textContent).toBe('4');
    expect(scoreEl.querySelector('[data-note-index="0"] .ds-accidental')?.textContent).toBe('#');

    // Toolbar button toggles the sharp off and on again.
    sharpBtn.click();
    expect(editor.getScore().tracks[0].notes[0].pitch).toBe(65);
    expect(sharpBtn.getAttribute('aria-pressed')).toBe('false');
    expect(scoreEl.querySelector('[data-note-index="0"] .ds-accidental')).toBeNull();
    sharpBtn.click();
    expect(editor.getScore().tracks[0].notes[0].pitch).toBe(66);
    expect(scoreEl.querySelector('[data-note-index="0"] .ds-accidental')?.textContent).toBe('#');

    // Undo / redo covers sharp edits.
    press(scoreEl, 'z', { ctrlKey: true });
    expect(editor.getScore().tracks[0].notes[0].pitch).toBe(65);
    press(scoreEl, 'z', { ctrlKey: true, shiftKey: true });
    expect(editor.getScore().tracks[0].notes[0].pitch).toBe(66);

    // Rests cannot take accidentals.
    press(scoreEl, '0');
    expect(sharpBtn.disabled).toBe(true);
    press(scoreEl, '#');
    expect(editor.getScore().tracks[0].notes[1].pitch).toBe(-1);

    // Readonly mode hides the sharp button and ignores #.
    press(scoreEl, 'ArrowLeft'); // active rest
    press(scoreEl, 'ArrowLeft'); // active note 0
    editor.setReadonly(true);
    expect(root.querySelector('[data-action="sharp"]')).toBeNull();
    press(scoreEl, '#');
    expect(editor.getScore().tracks[0].notes[0].pitch).toBe(66);
  });

  it('loads extensions with toolbar actions, panels, styles, render overlays and reversible updates', () => {
    const container = makeContainer();
    const events: string[] = [];
    let apiRef: EditorExtensionApi | null = null;
    let panelUpdates = 0;
    const extension: EditorExtension = {
      id: 'com.example.studio',
      name: 'Example Studio',
      version: 1,
      activate(api) {
        apiRef = api;
        api.addStyles('.studio-panel { color: rgb(1, 2, 3); }');
        api.registerPanel({
          id: 'inspector',
          mount(el, panelApi) {
            el.innerHTML = '<div class="studio-panel">inspector</div>';
            el.setAttribute('data-score-title', panelApi.getScore().title ?? '');
            return () => events.push('panel-cleanup');
          },
          update(elApi) {
            panelUpdates++;
            const panel = container.querySelector('[data-extension-panel="inspector"]');
            panel?.setAttribute('data-score-title', elApi.getScore().title ?? '');
          },
        });
        api.registerToolbarAction({
          id: 'mark',
          label: () => `Studio (${api.getScore().extensions?.['com.example.studio'] ? '1' : '0'})`,
          title: 'Toggle Studio mark',
          type: 'toggle',
          pressed: () => !!api.getScore().extensions?.['com.example.studio'],
          onActivate: () => {
            api.updateScore('Add studio mark', (draft) => {
              draft.extensions = {
                ...(draft.extensions ?? {}),
                'com.example.studio': { version: 1, data: { marks: ['accent'] } },
              };
            });
          },
        });
        api.onDispose(() => events.push('dispose'));
      },
      render(context) {
        return `<text class="studio-overlay-mark" x="${context.measures[0]?.x ?? 0}" y="12">${
          context.extension ? 'has-data' : 'no-data'
        }</text>`;
      },
    };
    const editor = create(container, {
      score: createEmptyScore(),
      extensions: [extension],
      lang: 'en',
      onExtensionError: (detail) => events.push(`error:${detail.phase}`),
    });
    const { root, scoreEl } = mount(editor);
    const button = root.querySelector('[data-action="ext:com.example.studio:mark"]') as HTMLButtonElement;
    expect(button).toBeTruthy();
    expect(button.textContent).toContain('Studio (0)');
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(root.querySelector('[data-extension-panel="inspector"]')).toBeTruthy();
    expect(document.head.querySelector('style[data-extension-style="com.example.studio"]')).toBeTruthy();
    expect(scoreEl.querySelector('.studio-overlay-mark')?.textContent).toBe('no-data');
    expect(panelUpdates).toBeGreaterThan(0);

    button.click();
    expect(editor.getScore().extensions?.['com.example.studio']).toEqual({
      version: 1,
      data: { marks: ['accent'] },
    });
    expect(scoreEl.querySelector('.studio-overlay-mark')?.textContent).toBe('has-data');
    expect(button.textContent).toContain('Studio (1)');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelector('[data-extension-panel="inspector"]')?.getAttribute('data-score-title')).toBe('');

    editor.undo();
    expect(editor.getScore().extensions).toBeUndefined();
    expect(scoreEl.querySelector('.studio-overlay-mark')?.textContent).toBe('no-data');
    editor.redo();
    expect(editor.getScore().extensions?.['com.example.studio']).toBeDefined();

    // Extension can execute a core Command through the same undo/redo history.
    apiRef!.executeCommand({
      label: 'Set extension title',
      do: (score) => {
        score.title = 'From studio';
      },
      undo: (score) => {
        delete score.title;
      },
    });
    expect(editor.getScore().title).toBe('From studio');
    editor.undo();
    expect(editor.getScore().title).toBeUndefined();
    editor.redo();
    expect(editor.getScore().title).toBe('From studio');

    // Read-only mode blocks extension score edits but keeps panel updates alive.
    editor.setReadonly(true);
    apiRef!.updateScore('Blocked', (draft) => {
      draft.tempo = 200;
    });
    expect(editor.getScore().tempo).toBe(100);
    editor.setReadonly(false);

    // Invalid ids are rejected.
    const container2 = makeContainer();
    expect(() =>
      create(container2, {
        score: createEmptyScore(),
        extensions: [
          {
            id: 'Bad Namespace',
            activate: () => undefined,
          },
        ],
      }),
    ).toThrow(/Invalid extension id/);

    editor.destroy();
    expect(events).toContain('dispose');
    expect(events).toContain('panel-cleanup');
    expect(events.some((event) => event.startsWith('error:'))).toBe(false);
    expect(document.head.querySelector('style[data-extension-style="com.example.studio"]')).toBeNull();
  });

  it('registers and unregisters runtime extensions and includes overlays in exports', () => {
    const container = makeContainer();
    const editor = create(container, {
      score: createEmptyScore({ tracks: [{ name: 'M', notes: [createNote(60, 1)] }] }),
      lang: 'en',
    });
    const { root, scoreEl } = mount(editor);
    const extension: EditorExtension = {
      id: 'runtime.layer',
      activate(api) {
        api.registerToolbarAction({ id: 'say', label: 'Runtime', onActivate: () => undefined });
      },
      render: () => '<text class="runtime-layer">runtime</text>',
      playback: (events) => events.map((event) => ({ ...event, pitch: event.pitch + 1 })),
    };
    expect(editor.getExtensions()).toEqual([]);
    expect(root.querySelector('[data-action="perform-extensions"]')).toBeNull();
    expect(editor.getPlayer().getTimeline().events[0].pitch).toBe(60);
    const uninstall = editor.registerExtension(extension);
    expect(editor.getExtensions()).toEqual(['runtime.layer']);
    expect(root.querySelector('[data-action="ext:runtime.layer:say"]')).toBeTruthy();
    expect(scoreEl.querySelector('.runtime-layer')).toBeTruthy();
    expect(editor.exportSVG()).toContain('runtime-layer');
    expect(editor.exportSVG({ view: 'jianpu' })).toContain('runtime-layer');
    expect(editor.getPlayer().getTimeline().events[0].pitch).toBe(61);
    const performBtn = root.querySelector('[data-action="perform-extensions"]') as HTMLButtonElement;
    expect(performBtn).toBeTruthy();
    expect(performBtn.getAttribute('aria-pressed')).toBe('true');
    performBtn.click();
    expect(editor.isPerformExtensionsEnabled()).toBe(false);
    expect(editor.getPlayer().getTimeline().events[0].pitch).toBe(60);
    expect(performBtn.getAttribute('aria-pressed')).toBe('false');
    editor.setPerformExtensions(true);
    expect(editor.getPlayer().getTimeline().events[0].pitch).toBe(61);

    expect(editor.unregisterExtension('runtime.layer')).toBe(true);
    expect(editor.unregisterExtension('runtime.layer')).toBe(false);
    expect(editor.getExtensions()).toEqual([]);
    expect(root.querySelector('[data-action="ext:runtime.layer:say"]')).toBeNull();
    expect(scoreEl.querySelector('.runtime-layer')).toBeNull();
    expect(editor.exportSVG()).not.toContain('runtime-layer');
    expect(root.querySelector('[data-action="perform-extensions"]')).toBeNull();
    expect(editor.getPlayer().getTimeline().events[0].pitch).toBe(60);

    // Calling the returned uninstall function is idempotent.
    const uninstallAgain = editor.registerExtension(extension);
    uninstallAgain();
    uninstallAgain();
    expect(editor.getExtensions()).toEqual([]);
    uninstall();
  });

  it('supports enabling and disabling an API-provided watermark', () => {
    const container = makeContainer();
    const editor = create(container, {
      score: createDemoScore(),
      watermark: { text: 'Internal Draft', opacity: 0.15 },
    });
    const { scoreEl } = mount(editor);
    expect(scoreEl.querySelector('.ds-watermark')).toBeTruthy();
    expect(editor.isWatermarkEnabled()).toBe(true);
    expect(editor.getWatermark()).toMatchObject({ text: 'Internal Draft', enabled: true });

    editor.setWatermarkEnabled(false);
    expect(scoreEl.querySelector('.ds-watermark')).toBeNull();
    expect(editor.isWatermarkEnabled()).toBe(false);
    expect(editor.getWatermark()).toMatchObject({ text: 'Internal Draft', enabled: false });
    expect(editor.exportSVG()).not.toContain('ds-watermark');

    editor.setWatermarkEnabled(true);
    expect(scoreEl.querySelector('.ds-watermark')).toBeTruthy();
    expect(editor.exportSVG()).toContain('Internal Draft');

    editor.setWatermark({ text: 'Confidential', enabled: false });
    expect(scoreEl.querySelector('.ds-watermark')).toBeNull();
    editor.setWatermarkEnabled(true);
    expect(scoreEl.querySelector('.ds-watermark')).toBeTruthy();
    expect(editor.exportSVG()).toContain('Confidential');

    editor.setWatermark(null);
    expect(scoreEl.querySelector('.ds-watermark')).toBeNull();
    expect(editor.getWatermark()).toBeNull();
  });

  it('mounts toolbar and jianpu score', () => {
    const container = makeContainer();
    const editor = create(container, { score: createDemoScore() });
    const { root, scoreEl } = mount(editor);
    expect(root.classList.contains('ds-root')).toBe(true);
    expect(root.querySelector('[data-action="play"]')).toBeTruthy();
    expect(root.querySelector('[data-action="key"]')).toBeTruthy();
    expect(scoreEl.querySelector('svg')).toBeTruthy();
    expect(scoreEl.querySelectorAll('[data-note-index]').length).toBe(30);
    expect(editor.getScore().tracks[0].notes.length).toBe(30);
  });

  it('supports keyboard jianpu input, dots, rests, octave and cursor movement', () => {
    const container = makeContainer();
    const editor = create(container, { score: createEmptyScore(), inputMethod: 'jianpu' });
    const { scoreEl } = mount(editor);
    editor.focusScore();

    press(scoreEl, '1');
    press(scoreEl, '2');
    press(scoreEl, '.');
    press(scoreEl, '3');
    press(scoreEl, 'ArrowUp');
    press(scoreEl, '0');
    press(scoreEl, 'ArrowLeft');

    const notes = editor.getScore().tracks[0].notes;
    expect(notes.map((n) => n.pitch)).toEqual([60, 62, 76, -1]);
    expect(notes[1].duration).toBe(1.5);
    // ArrowUp raises active note (3) by an octave, inputOctave becomes 1 for the rest
    expect(notes[2].pitch).toBe(76);
    expect(notes[3].pitch).toBe(-1);
    expect(notes[3].duration).toBe(1);
    // ArrowLeft moved cursor from 4 to 3 (active is note 2)
    const active = scoreEl.querySelector('[data-note-index="2"]');
    expect(active?.classList.contains('is-active')).toBe(true);
  });

  it('supports duration keys, backspace/delete, undo and redo', () => {
    const container = makeContainer();
    const editor = create(container, { score: createEmptyScore(), inputMethod: 'jianpu' });
    const { scoreEl } = mount(editor);
    editor.focusScore();

    press(scoreEl, '='); // quarter -> half
    press(scoreEl, '1');
    press(scoreEl, '-'); // back to quarter for next
    press(scoreEl, '2');
    expect(editor.getScore().tracks[0].notes.map((n) => n.duration)).toEqual([2, 1]);

    press(scoreEl, 'Backspace');
    expect(editor.getScore().tracks[0].notes).toHaveLength(1);

    press(scoreEl, 'z', { ctrlKey: true });
    expect(editor.getScore().tracks[0].notes).toHaveLength(2);
    press(scoreEl, 'z', { ctrlKey: true, shiftKey: true });
    expect(editor.getScore().tracks[0].notes).toHaveLength(1);
  });

  it('edits lyrics per note with coalesced undo and Enter advances to the next note', () => {
    const container = makeContainer();
    const editor = create(container, { score: createEmptyScore(), inputMethod: 'jianpu' });
    const { root, scoreEl } = mount(editor);
    press(scoreEl, '1');
    press(scoreEl, '2');
    press(scoreEl, 'ArrowLeft'); // active note 0
    const lyricInput = root.querySelector('[data-action="lyric"]') as HTMLInputElement;
    expect(lyricInput).toBeTruthy();

    lyricInput.focus();
    lyricInput.value = 'Hel';
    lyricInput.dispatchEvent(new Event('input', { bubbles: true }));
    lyricInput.value = 'Hello';
    lyricInput.dispatchEvent(new Event('input', { bubbles: true }));
    expect(editor.getScore().tracks[0].notes[0].lyric).toBe('Hello');

    // Enter moves to the next note and keeps lyric input focused
    lyricInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(lyricInput.value).toBe('');
    expect(root.querySelector('[data-note-index="1"]')?.classList.contains('is-active')).toBe(true);

    editor.focusScore();
    press(scoreEl, 'z', { ctrlKey: true });
    expect(editor.getScore().tracks[0].notes[0].lyric).toBeUndefined();
  });

  it('changes key, time signature and tempo through the toolbar', () => {
    const container = makeContainer();
    const editor = create(container, { score: createEmptyScore(), inputMethod: 'jianpu' });
    const { root, scoreEl } = mount(editor);
    press(scoreEl, '1');
    press(scoreEl, '2');
    press(scoreEl, '3');

    const keySelect = root.querySelector('[data-action="key"]') as HTMLSelectElement;
    keySelect.value = '7';
    keySelect.dispatchEvent(new Event('change', { bubbles: true }));
    const score = editor.getScore();
    expect(score.key).toBe(7);
    expect(score.tracks[0].notes.map((n) => degreeFromPitch(n.pitch, score.key)?.degree)).toEqual([1, 2, 3]);
    expect(score.tracks[0].notes.map((n) => n.pitch)).toEqual([67, 69, 71]);

    const timeSelect = root.querySelector('[data-action="time"]') as HTMLSelectElement;
    timeSelect.value = '3/4';
    timeSelect.dispatchEvent(new Event('change', { bubbles: true }));
    expect(editor.getScore().timeSignature).toEqual([3, 4]);

    const tempoInput = root.querySelector('[data-action="tempo"]') as HTMLInputElement;
    tempoInput.value = '132';
    tempoInput.dispatchEvent(new Event('change', { bubbles: true }));
    expect(editor.getScore().tempo).toBe(132);
  });

  it('transposes up and down by semitone', () => {
    const container = makeContainer();
    const editor = create(container, {
      score: buildDemoScore(0, [
        { degree: 1, duration: 1 },
        { degree: 3, duration: 1 },
      ]),
    });
    const { root } = mount(editor);
    (root.querySelector('[data-action="transpose-up"]') as HTMLButtonElement).click();
    expect(editor.getScore().key).toBe(1);
    expect(editor.getScore().tracks[0].notes.map((n) => n.pitch)).toEqual([61, 65]);
    (root.querySelector('[data-action="transpose-down"]') as HTMLButtonElement).click();
    expect(editor.getScore().key).toBe(0);
    expect(editor.getScore().tracks[0].notes.map((n) => n.pitch)).toEqual([60, 64]);
  });

  it('exports JSON, MusicXML and MIDI and keeps export available in readonly mode', () => {
    const container = makeContainer();
    const editor = create(container, { score: createDemoScore(), lang: 'en' });
    const { root } = mount(editor);
    expect(root.querySelector('[data-action="export"]')).toBeTruthy();

    const json = editor.exportJSON();
    expect(JSON.parse(json).title).toBe('Ode to Joy');
    const xml = editor.exportMusicXML();
    expect(xml).toContain('<score-partwise version="4.0">');
    expect(xml).toContain('<work-title>Ode to Joy</work-title>');
    const midi = editor.exportMIDI();
    expect(midi).toBeInstanceOf(Uint8Array);
    expect(String.fromCharCode(...Array.from(midi.subarray(0, 4)))).toBe('MThd');
    expect(editor.exportScore('musicxml')).toBe(xml);
    expect(editor.exportScore('midi')).toEqual(midi);
    const svg = editor.exportSVG();
    expect(svg).toContain('<svg');
    expect(editor.exportScore('svg')).toBe(svg);
    expect(root.querySelector('[data-action="export"] option[value="svg"]')).toBeTruthy();
    expect(root.querySelector('[data-action="export"] option[value="png"]')).toBeTruthy();
    expect(root.querySelector('[data-action="export"] option[value="pdf"]')).toBeTruthy();
    expect(typeof editor.exportPNG).toBe('function');
    expect(typeof editor.exportPDF).toBe('function');

    editor.setReadonly(true);
    expect(root.querySelector('[data-action="export"]')).toBeTruthy();
    expect(root.querySelector('[data-action="title"]')).toBeNull();
    expect(root.querySelector('[data-action="octave-up"]')).toBeNull();
  });

  it('provides octave up/down buttons for the active note', () => {
    const container = makeContainer();
    const editor = create(container, { score: createEmptyScore(), lang: 'zh', view: 'jianpu' });
    const { root, scoreEl } = mount(editor);
    const upBtn = root.querySelector('[data-action="octave-up"]') as HTMLButtonElement;
    const downBtn = root.querySelector('[data-action="octave-down"]') as HTMLButtonElement;
    expect(upBtn).toBeTruthy();
    expect(downBtn).toBeTruthy();
    expect(upBtn.textContent).toContain('高音');
    expect(downBtn.textContent).toContain('低音');
    // Disabled until a pitched note is active
    expect(upBtn.disabled).toBe(true);
    expect(downBtn.disabled).toBe(true);

    press(scoreEl, '1'); // insert C4, active note 0
    expect(upBtn.disabled).toBe(false);
    expect(downBtn.disabled).toBe(false);

    upBtn.click(); // C4 -> C5 (one high-octave dot)
    expect(editor.getScore().tracks[0].notes[0].pitch).toBe(72);
    expect(scoreEl.querySelector('[data-note-index="0"] .ds-octave-dot')).toBeTruthy();

    upBtn.click(); // C5 -> C6 (two dots)
    expect(editor.getScore().tracks[0].notes[0].pitch).toBe(84);
    downBtn.click(); // back to C5
    expect(editor.getScore().tracks[0].notes[0].pitch).toBe(72);

    // Newly inserted notes follow the active note's octave
    press(scoreEl, '2');
    expect(editor.getScore().tracks[0].notes[1].pitch).toBe(74);

    // Rests cannot be pitched up/down
    press(scoreEl, '0');
    expect(upBtn.disabled).toBe(true);
    expect(downBtn.disabled).toBe(true);
  });

  it('edits song title and author with live preview, coalesced undo and API setters', () => {
    const container = makeContainer();
    const editor = create(container, { score: createEmptyScore(), lang: 'en' });
    const { root, scoreEl } = mount(editor);
    const titleInput = root.querySelector('[data-action="title"]') as HTMLInputElement;
    const composerInput = root.querySelector('[data-action="composer"]') as HTMLInputElement;
    expect(titleInput).toBeTruthy();
    expect(composerInput).toBeTruthy();
    expect(titleInput.placeholder).toBe('Song title…');

    titleInput.focus();
    titleInput.value = 'My';
    titleInput.dispatchEvent(new Event('input', { bubbles: true }));
    titleInput.value = 'My Song';
    titleInput.dispatchEvent(new Event('input', { bubbles: true }));
    expect(editor.getScore().title).toBe('My Song');
    expect(scoreEl.querySelector('.ds-title')?.textContent).toBe('My Song');

    composerInput.focus();
    composerInput.value = '  Alice  ';
    composerInput.dispatchEvent(new Event('input', { bubbles: true }));
    composerInput.blur();
    composerInput.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    expect(editor.getScore().composer).toBe('Alice');
    expect(scoreEl.querySelector('.ds-composer')?.textContent).toBe('Alice');

    // Title edits were coalesced into one undo step; undo restores no title
    editor.undo();
    expect(editor.getScore().composer).toBeUndefined();
    editor.undo();
    expect(editor.getScore().title).toBeUndefined();

    // Programmatic API
    editor.setTitle('New Title');
    editor.setComposer('Bob');
    expect(editor.getScore().title).toBe('New Title');
    expect(editor.getScore().composer).toBe('Bob');
    editor.setTitle('   ');
    expect(editor.getScore().title).toBeUndefined();
  });

  it('hides metadata inputs in readonly mode and updates them when loading a score', () => {
    const container = makeContainer();
    const editor = create(container, { score: createEmptyScore(), readonly: true });
    const { root } = mount(editor);
    expect(root.querySelector('[data-action="title"]')).toBeNull();
    expect(root.querySelector('[data-action="composer"]')).toBeNull();
    editor.setReadonly(false);
    const titleInput = root.querySelector('[data-action="title"]') as HTMLInputElement;
    expect(titleInput).toBeTruthy();
    editor.loadScore(buildDemoScore(0, [{ degree: 1, duration: 1 }], { title: 'Loaded', composer: 'Composer X' }));
    expect((root.querySelector('[data-action="title"]') as HTMLInputElement).value).toBe('Loaded');
    expect((root.querySelector('[data-action="composer"]') as HTMLInputElement).value).toBe('Composer X');
  });

  it('multi-selects notes with Shift/Ctrl click and copies/pastes them', () => {
    const container = makeContainer();
    const editor = create(container, {
      score: buildDemoScore(0, [
        { degree: 1, duration: 1, lyric: 'a' },
        { degree: 2, duration: 1, lyric: 'b' },
        { degree: 3, duration: 1, lyric: 'c' },
        { degree: 4, duration: 1, lyric: 'd' },
      ]),
      lang: 'en',
      view: 'jianpu',
    });
    const { root, scoreEl } = mount(editor);
    const live = root.querySelector('[data-role="live"]') as HTMLElement;
    const copyBtn = root.querySelector('[data-action="copy"]') as HTMLButtonElement;
    const pasteBtn = root.querySelector('[data-action="paste"]') as HTMLButtonElement;
    expect(copyBtn.textContent).toContain('Copy');
    expect(pasteBtn.textContent).toContain('Paste');

    // Shift-click selects a contiguous range of 3 notes
    clickNote(scoreEl, 0);
    clickNote(scoreEl, 2, { shiftKey: true });
    expect(editor.getSelection()).toEqual({ trackIndex: 0, start: 0, end: 3 });
    expect(editor.getSelectedIndices()).toEqual([0, 1, 2]);
    expect(scoreEl.querySelectorAll('.ds-note-group.is-selected')).toHaveLength(3);
    expect(root.querySelector('.ds-hints-meta')?.textContent).toBe('Looping notes 1–3');

    // Copy all 3 selected notes (toolbar button)
    copyBtn.click();
    expect(live.textContent).toBe('Copied 3 notes');

    // Click a destination note and paste -> 3 notes inserted after it
    clickNote(scoreEl, 3);
    pasteBtn.click();
    expect(live.textContent).toBe('Pasted 3 notes');
    const pasted = editor.getScore().tracks[0].notes;
    expect(pasted.map((n) => n.pitch)).toEqual([60, 62, 64, 65, 60, 62, 64]);
    expect(pasted.slice(4).map((n) => n.lyric)).toEqual(['a', 'b', 'c']);
    expect(editor.getSelection()).toBeNull();

    // Ctrl-click toggles non-contiguous notes; loop is disabled for non-contiguous selections
    clickNote(scoreEl, 0);
    clickNote(scoreEl, 2, { ctrlKey: true });
    expect(editor.getSelection()).toEqual({ trackIndex: 0, start: 0, end: 3, indices: [0, 2] });
    expect(editor.getSelectedIndices()).toEqual([0, 2]);
    expect(scoreEl.querySelectorAll('.ds-note-group.is-selected')).toHaveLength(2);
    expect(root.querySelector('.ds-hints-meta')?.textContent).toBe('2 notes selected');
    expect(editor.getLoop()).toBeNull();
    expect(editor.getPlayer().getLoop()).toBeNull();
    expect((root.querySelector('[data-action="loop"]') as HTMLButtonElement).disabled).toBe(true);

    // Copy non-contiguous notes (keyboard) and paste at cursor
    const modOptions = { ctrlKey: true };
    press(scoreEl, 'c', modOptions);
    expect(live.textContent).toBe('Copied 2 notes');
    clickNote(scoreEl, 3);
    press(scoreEl, 'v', modOptions);
    expect(editor.getSelectedIndices()).toEqual([]);
    expect(editor.getScore().tracks[0].notes).toHaveLength(9);

    // Deleting a non-contiguous selection removes exactly those notes and is one undo step
    clickNote(scoreEl, 0);
    clickNote(scoreEl, 2, { ctrlKey: true });
    press(scoreEl, 'Delete');
    expect(editor.getScore().tracks[0].notes).toHaveLength(7);
    press(scoreEl, 'z', modOptions);
    expect(editor.getScore().tracks[0].notes).toHaveLength(9);
  });

  it('extends selection with Shift+Arrow keys', () => {
    const container = makeContainer();
    const editor = create(container, {
      score: buildDemoScore(0, [
        { degree: 1, duration: 1 },
        { degree: 2, duration: 1 },
        { degree: 3, duration: 1 },
        { degree: 4, duration: 1 },
      ]),
      lang: 'en',
    });
    const { scoreEl } = mount(editor);
    press(scoreEl, 'ArrowRight'); // cursor 1, active note 0
    press(scoreEl, 'ArrowRight', { shiftKey: true });
    expect(editor.getSelection()).toEqual({ trackIndex: 0, start: 0, end: 2 });
    expect(scoreEl.querySelectorAll('.ds-note-group.is-selected')).toHaveLength(2);
    press(scoreEl, 'ArrowRight', { shiftKey: true });
    expect(editor.getSelection()).toEqual({ trackIndex: 0, start: 0, end: 3 });
  });

  it('copies, pastes and deletes notes', () => {
    const container = makeContainer();
    const editor = create(container, {
      score: buildDemoScore(0, [
        { degree: 1, duration: 1 },
        { degree: 2, duration: 1 },
      ]),
    });
    const { root, scoreEl } = mount(editor);
    press(scoreEl, 'ArrowRight'); // cursor at end? initially cursor 0; ArrowRight -> 1 (active note 0)
    (root.querySelector('[data-action="copy"]') as HTMLButtonElement).click();
    press(scoreEl, 'ArrowRight'); // cursor 2 (end)
    (root.querySelector('[data-action="paste"]') as HTMLButtonElement).click();
    expect(editor.getScore().tracks[0].notes.map((n) => n.pitch)).toEqual([60, 62, 60]);
    (root.querySelector('[data-action="delete"]') as HTMLButtonElement).click();
    expect(editor.getScore().tracks[0].notes.map((n) => n.pitch)).toEqual([60, 62]);

    (root.querySelector('[data-action="undo"]') as HTMLButtonElement).click();
    expect(editor.getScore().tracks[0].notes).toHaveLength(3);
    (root.querySelector('[data-action="redo"]') as HTMLButtonElement).click();
    expect(editor.getScore().tracks[0].notes).toHaveLength(2);
  });

  it('selects loop range via API and emits selection/loop events', () => {
    const container = makeContainer();
    const editor = create(container, { score: createDemoScore() });
    const selectionEvents: unknown[] = [];
    const loopEvents: unknown[] = [];
    editor.on('selectionChange', (sel) => selectionEvents.push(sel));
    editor.on('loopChange', (loop) => loopEvents.push(loop));

    editor.setLoopRange(2, 6);
    expect(editor.getSelection()).toEqual({ trackIndex: 0, start: 2, end: 6 });
    expect(editor.getLoop()).toEqual({ start: 2, end: 6 });
    expect(editor.getPlayer().getLoop()).toEqual({ start: 2, end: 6 });
    expect(selectionEvents).toEqual([{ trackIndex: 0, start: 2, end: 6 }]);
    expect(loopEvents[loopEvents.length - 1]).toEqual({ start: 2, end: 6 });

    editor.clearLoop();
    expect(editor.getLoop()).toBeNull();
    expect(editor.getPlayer().getLoop()).toBeNull();
    expect(editor.getSelection()).not.toBeNull();

    editor.clearSelection();
    expect(editor.getSelection()).toBeNull();
  });

  it('supports drag selection over notes', () => {
    const container = makeContainer();
    const editor = create(container, { score: createDemoScore() });
    const { scoreEl } = mount(editor);
    const groups = scoreEl.querySelectorAll('[data-note-index]');
    const g0 = groups[0] as Element;
    const g2 = groups[2] as Element;
    Object.defineProperty(document, 'elementFromPoint', { value: () => g2, configurable: true });
    g0.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, clientX: 5, clientY: 5 }),
    );
    window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 120, clientY: 5 }));
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 120, clientY: 5 }));
    expect(editor.getSelection()).toEqual({ trackIndex: 0, start: 0, end: 3 });
    expect(editor.getLoop()).toEqual({ start: 0, end: 3 });
    expect(editor.getPlayer().getLoop()).toEqual({ start: 0, end: 3 });
  });

  it('double-click selects a whole measure for looping', () => {
    const container = makeContainer();
    const editor = create(container, { score: createDemoScore() });
    const { scoreEl } = mount(editor);
    const group = scoreEl.querySelector('[data-note-index="5"]') as Element;
    group.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(editor.getSelection()).toEqual({ trackIndex: 0, start: 4, end: 8 });
    expect(editor.getLoop()).toEqual({ start: 4, end: 8 });
  });

  it('switches jianpu / staff views while keeping cursor position', () => {
    const container = makeContainer();
    const editor = create(container, { score: createDemoScore(), view: 'jianpu' });
    const { root, scoreEl } = mount(editor);
    press(scoreEl, 'ArrowRight'); // cursor 1, active note 0
    press(scoreEl, 'ArrowRight'); // cursor 2, active note 1
    expect(scoreEl.querySelector('[data-note-index="1"]')?.classList.contains('is-active')).toBe(true);
    expect(scoreEl.querySelector('.ds-digit')).toBeTruthy();
    (root.querySelector('[data-action="view-staff"]') as HTMLButtonElement).click();
    expect(editor.getView()).toBe('staff');
    expect(localStorage.getItem(VIEW_STORAGE_KEY)).toBe('staff');
    expect(scoreEl.querySelector('.ds-notehead')).toBeTruthy();
    expect(scoreEl.querySelector('.ds-digit')).toBeNull();
    // The same active note and caret stay selected after the view switch
    expect(scoreEl.querySelector('[data-note-index="1"]')?.classList.contains('is-active')).toBe(true);
    expect(scoreEl.querySelector('.ds-cursor')).toBeTruthy();
    expect(root.querySelector('[data-action="view-staff"]')?.getAttribute('aria-pressed')).toBe('true');
    (root.querySelector('[data-action="view-jianpu"]') as HTMLButtonElement).click();
    expect(editor.getView()).toBe('jianpu');
    expect(localStorage.getItem(VIEW_STORAGE_KEY)).toBe('jianpu');
    expect(scoreEl.querySelector('.ds-digit')).toBeTruthy();
    expect(scoreEl.querySelector('[data-note-index="1"]')?.classList.contains('is-active')).toBe(true);
  });

  it('defaults to staff view and remembers a user-selected jianpu view next time', () => {
    const container = makeContainer();
    const editor = create(container, { score: createDemoScore(), lang: 'en' });
    const { root, scoreEl } = mount(editor);
    expect(editor.getView()).toBe('staff');
    expect(scoreEl.querySelector('.ds-notehead')).toBeTruthy();
    expect(scoreEl.querySelector('.ds-digit')).toBeNull();
    expect(root.querySelector('[data-action="view-staff"]')?.getAttribute('aria-pressed')).toBe('true');
    // Staff view button comes before Jianpu in the toolbar
    const viewButtons = root.querySelectorAll('.ds-segmented .ds-seg-btn');
    expect(viewButtons[0]?.getAttribute('data-action')).toBe('view-staff');
    expect(viewButtons[1]?.getAttribute('data-action')).toBe('view-jianpu');

    // User picks jianpu from the toolbar: preference is saved
    (root.querySelector('[data-action="view-jianpu"]') as HTMLButtonElement).click();
    expect(editor.getView()).toBe('jianpu');
    expect(localStorage.getItem(VIEW_STORAGE_KEY)).toBe('jianpu');
    expect(scoreEl.querySelector('.ds-digit')).toBeTruthy();

    // Next editor instance resolves the saved preference directly
    const container2 = makeContainer();
    const second = create(container2, { score: createDemoScore(), lang: 'en' });
    const secondView = mount(second);
    expect(second.getView()).toBe('jianpu');
    expect(secondView.root.querySelector('[data-action="view-jianpu"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(secondView.scoreEl.querySelector('.ds-digit')).toBeTruthy();

    // Explicit config still forces a view and leaves the stored preference untouched
    const container3 = makeContainer();
    const forced = create(container3, { score: createDemoScore(), view: 'staff', lang: 'en' });
    expect(forced.getView()).toBe('staff');
    expect(localStorage.getItem(VIEW_STORAGE_KEY)).toBe('jianpu');
  });

  it('supports partial community language catalogues with English fallback', () => {
    const container = makeContainer();
    const editor = create(container, {
      score: createEmptyScore(),
      lang: 'ja',
      catalogs: {
        ja: {
          'toolbar.play': '再生',
          'toolbar.loop': 'ループ',
        },
      },
    });
    const root = (editor as unknown as { root: HTMLElement }).root;
    expect(editor.getLanguage()).toBe('ja');
    expect(root.querySelector('[data-action="play"] .ds-btn-label')?.textContent).toBe('再生');
    // Missing keys fall back to the authoritative English catalogue
    expect(root.querySelector('[data-action="stop"]')?.getAttribute('aria-label')).toBe('Stop');
    // Explicit language forces the setting: the quick switch is hidden
    expect(root.querySelector('[data-action="lang"]')).toBeNull();
  });

  it('zooms the score content through toolbar controls, shortcuts, API and persistence', () => {
    const container = makeContainer();
    const editor = create(container, {
      score: createEmptyScore({ tracks: [{ name: 'M', notes: [createNote(60, 1)] }] }),
      lang: 'en',
      width: 800,
    });
    const { root, scoreEl } = mount(editor);
    expect(editor.getZoom()).toBe(1);
    expect(editor.getZoomPercent()).toBe(100);
    expect(root.getAttribute('data-zoom')).toBe('100');
    expect(scoreEl.style.width).toBe('798px');

    const zoomIn = root.querySelector('[data-action="zoom-in"]') as HTMLButtonElement;
    const zoomOut = root.querySelector('[data-action="zoom-out"]') as HTMLButtonElement;
    const zoomSelect = root.querySelector('[data-action="zoom"]') as HTMLSelectElement;
    expect(zoomIn).toBeTruthy();
    expect(zoomOut).toBeTruthy();
    expect(zoomSelect.value).toBe('1');

    zoomIn.click();
    expect(editor.getZoom()).toBe(1.25);
    expect(editor.getZoomPercent()).toBe(125);
    expect(root.getAttribute('data-zoom')).toBe('125');
    expect(scoreEl.style.width).toBe(`${Math.round(798 * 1.25)}px`);
    expect(localStorage.getItem(ZOOM_STORAGE_KEY)).toBe('1.25');

    zoomOut.click();
    expect(editor.getZoom()).toBe(1);
    zoomSelect.value = '1.5';
    zoomSelect.dispatchEvent(new Event('change', { bubbles: true }));
    expect(editor.getZoom()).toBe(1.5);
    expect(root.getAttribute('data-zoom')).toBe('150');
    expect(scoreEl.style.width).toBe(`${Math.round(798 * 1.5)}px`);

    press(scoreEl, '+', { ctrlKey: true });
    expect(editor.getZoom()).toBe(1.75);
    press(scoreEl, '0', { ctrlKey: true });
    expect(editor.getZoom()).toBe(1);

    editor.setZoom(5);
    expect(editor.getZoom()).toBe(2);
    expect(zoomIn.disabled).toBe(true);
    expect(root.getAttribute('data-zoom')).toBe('200');
    editor.setZoom(0.1);
    expect(editor.getZoom()).toBe(0.5);
    expect(zoomOut.disabled).toBe(true);
    expect(root.getAttribute('data-zoom')).toBe('50');

    editor.setZoom(1.1, { persist: true });
    expect(zoomSelect.value).toBe('1.1');
    expect(Array.from(zoomSelect.options).find((option) => option.value === '1.1')?.textContent).toBe('110%');

    // Stored preference is used when no explicit zoom config is passed.
    const restored = create(makeContainer(), { score: createEmptyScore(), lang: 'en' });
    expect(restored.getZoom()).toBe(1.1);
    const forced = create(makeContainer(), { score: createEmptyScore(), lang: 'en', zoom: 2 });
    expect(forced.getZoom()).toBe(2);
  });

  it('hides editing UI in readonly mode while keeping playback controls and selection', () => {
    const container = makeContainer();
    const editor = create(container, { score: createDemoScore(), readonly: true });
    const { root, scoreEl } = mount(editor);
    expect(root.querySelector('[data-action="play"]')).toBeTruthy();
    expect(root.querySelector('[data-action="loop"]')).toBeTruthy();
    expect(root.querySelector('[data-action="zoom-in"]')).toBeTruthy();
    expect(root.querySelector('[data-action="zoom"]')).toBeTruthy();
    expect(root.querySelector('[data-action="key"]')).toBeNull();
    expect(root.querySelector('[data-action="lyric"]')).toBeNull();
    expect(root.querySelector('[data-action="undo"]')).toBeNull();
    expect(scoreEl.querySelector('.ds-cursor')).toBeNull();

    // Keyboard editing is disabled
    press(scoreEl, '1');
    expect(editor.getScore().tracks[0].notes.length).toBe(30);

    // Selection for looping still works
    editor.setLoopRange(0, 4);
    expect(editor.getLoop()).toEqual({ start: 0, end: 4 });
    expect(root.querySelector('.ds-note-group.is-selected')).toBeTruthy();
  });

  it('respects forced language/theme and lets auto mode remember manual choices', () => {
    const container = makeContainer();
    const forced = create(container, { score: createEmptyScore(), lang: 'zh', theme: 'dark' });
    const forcedRoot = (forced as unknown as { root: HTMLElement }).root;
    expect(forcedRoot.getAttribute('data-duoscore-theme')).toBe('dark');
    expect(forcedRoot.querySelector('[data-action="lang"]')).toBeNull();
    expect(forcedRoot.querySelector('[data-action="theme"]')).toBeNull();
    expect(forcedRoot.querySelector('[data-action="play"] .ds-btn-label')?.textContent).toBe('播放');

    // Auto mode: browser reports zh, manual switch persists across instances
    Object.defineProperty(navigator, 'language', { value: 'zh-CN', configurable: true });
    const container2 = makeContainer();
    const auto = create(container2, { score: createEmptyScore(), theme: 'auto', lang: 'auto' });
    const autoRoot = (auto as unknown as { root: HTMLElement }).root;
    expect(auto.getLanguage()).toBe('zh');
    expect(autoRoot.querySelector('[data-action="play"] .ds-btn-label')?.textContent).toBe('播放');
    expect(autoRoot.querySelector('[data-action="lang"]')).toBeTruthy();
    (autoRoot.querySelector('[data-action="lang"]') as HTMLButtonElement).click();
    expect(auto.getLanguage()).toBe('en');
    expect(localStorage.getItem(LANG_STORAGE_KEY)).toBe('en');

    // New instance stays English even though navigator is zh
    const container3 = makeContainer();
    const reloaded = create(container3, { score: createEmptyScore(), lang: 'auto' });
    expect(reloaded.getLanguage()).toBe('en');

    // Theme manual switch persists
    (autoRoot.querySelector('[data-action="theme"]') as HTMLButtonElement).click();
    const firstTheme = auto.getTheme();
    expect(['light', 'dark']).toContain(localStorage.getItem(THEME_STORAGE_KEY));
    const container4 = makeContainer();
    const reloadedTheme = create(container4, { score: createEmptyScore(), theme: 'auto' });
    expect(reloadedTheme.getTheme()).toBe(firstTheme);
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    expect(['light', 'dark']).toContain(stored);
  });

  it('can disable theme and language switching to follow the external system', () => {
    const originalMatchMedia = window.matchMedia;
    let systemDark = true;
    const mediaListeners: Array<(event: { matches: boolean }) => void> = [];
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      get matches() {
        return query.includes('dark') ? systemDark : false;
      },
      media: query,
      onchange: null,
      addEventListener: (_event: string, handler: (event: { matches: boolean }) => void) =>
        mediaListeners.push(handler),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })) as unknown as typeof window.matchMedia;
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    localStorage.setItem(LANG_STORAGE_KEY, 'en');
    Object.defineProperty(navigator, 'language', { value: 'zh-CN', configurable: true });
    Object.defineProperty(navigator, 'languages', { value: ['zh-CN'], configurable: true });
    try {
      const container = makeContainer();
      const editor = create(container, {
        score: createEmptyScore(),
        theme: 'auto',
        lang: 'auto',
        themeEnabled: false,
        languageEnabled: false,
      });
      const root = (editor as unknown as { root: HTMLElement }).root;
      expect(editor.getTheme()).toBe('dark'); // ignores stored light, follows system dark
      expect(editor.getLanguage()).toBe('zh'); // ignores stored en, follows browser zh
      expect(editor.isThemeEnabled()).toBe(false);
      expect(editor.isLanguageEnabled()).toBe(false);
      expect(root.querySelector('[data-action="theme"]')).toBeNull();
      expect(root.querySelector('[data-action="lang"]')).toBeNull();

      // System changes are followed while disabled.
      systemDark = false;
      mediaListeners.forEach((handler) => handler({ matches: false }));
      expect(editor.getTheme()).toBe('light');
      Object.defineProperty(navigator, 'language', { value: 'en-US', configurable: true });
      Object.defineProperty(navigator, 'languages', { value: ['en-US'], configurable: true });
      window.dispatchEvent(new Event('languagechange'));
      expect(editor.getLanguage()).toBe('en');

      // Explicit setters are ignored while disabled.
      editor.setTheme('dark');
      expect(editor.getTheme()).toBe('light');
      editor.setLanguage('zh');
      expect(editor.getLanguage()).toBe('en');

      // Re-enabling restores configured resolution (stored preferences).
      localStorage.setItem(THEME_STORAGE_KEY, 'dark');
      localStorage.setItem(LANG_STORAGE_KEY, 'zh');
      editor.setThemeEnabled(true);
      expect(editor.getTheme()).toBe('dark');
      expect(root.querySelector('[data-action="theme"]')).toBeTruthy();
      editor.setLanguageEnabled(true);
      expect(editor.getLanguage()).toBe('zh');
      expect(root.querySelector('[data-action="lang"]')).toBeTruthy();

      // Disabling at runtime follows the external system again.
      editor.setThemeEnabled(false);
      expect(editor.getTheme()).toBe('light'); // system light, ignores stored dark
      expect(root.querySelector('[data-action="theme"]')).toBeNull();
      editor.setLanguageEnabled(false);
      expect(editor.getLanguage()).toBe('en'); // browser en, ignores stored zh
      expect(root.querySelector('[data-action="lang"]')).toBeNull();
    } finally {
      window.matchMedia = originalMatchMedia;
      Object.defineProperty(navigator, 'language', { value: 'en-US', configurable: true });
      Object.defineProperty(navigator, 'languages', { value: ['en-US'], configurable: true });
    }
  });

  it('detects system dark theme in auto mode', () => {
    const original = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('dark'),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })) as unknown as typeof window.matchMedia;
    try {
      const container = makeContainer();
      const editor = create(container, { score: createEmptyScore(), theme: 'auto' });
      const root = (editor as unknown as { root: HTMLElement }).root;
      expect(editor.getTheme()).toBe('dark');
      expect(root.getAttribute('data-duoscore-theme')).toBe('dark');
    } finally {
      window.matchMedia = original;
    }
  });

  it('loads scores from JSON and emits change', () => {
    const container = makeContainer();
    const editor = create(container, { score: createEmptyScore() });
    const changes: number[] = [];
    editor.on('change', (score) => changes.push(score.tracks[0].notes.length));
    editor.loadScore(createDemoScore());
    expect(editor.getScore().tracks[0].notes.length).toBe(30);
    expect(changes).toEqual([30]);
    expect(() => editor.loadScore('{bad json')).toThrow();
  });

  it('isolates styles in Shadow DOM when shadow is enabled', () => {
    const container = makeContainer();
    const editor = create(container, { score: createDemoScore(), shadow: true });
    const shadow = container.shadowRoot;
    expect(shadow).toBeTruthy();
    expect(shadow?.querySelector('style[data-duoscore-style]')).toBeTruthy();
    expect(shadow?.querySelector('.ds-root')).toBeTruthy();
    expect(shadow?.querySelector('[data-note-index]')).toBeTruthy();
    editor.destroy();
  });

  it('emits root-level change callback', () => {
    const container = makeContainer();
    const onChange = vi.fn();
    const editor = create(container, { score: createEmptyScore(), inputMethod: 'jianpu', onChange });
    const { scoreEl } = mount(editor);
    press(scoreEl, '3');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].tracks[0].notes[0].pitch).toBe(64);
  });
});
