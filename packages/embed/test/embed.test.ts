import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyScore, createNote } from '@duoscore/core';
import { DuoScoreElement, attachIframeBridge, defineDuoscoreElement } from '../src';
import '../src';

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe('<duoscore-editor>', () => {
  const created: DuoScoreElement[] = [];

  function makeElement(attrs: Record<string, string> = {}): DuoScoreElement {
    const el = document.createElement('duoscore-editor') as DuoScoreElement;
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    document.body.appendChild(el);
    created.push(el);
    return el;
  }

  afterEach(() => {
    for (const el of created) el.remove();
    created.length = 0;
    document.body.innerHTML = '';
  });

  it('is registered and upgrades elements', () => {
    expect(customElements.get('duoscore-editor')).toBe(DuoScoreElement);
    defineDuoscoreElement(); // idempotent
    const el = makeElement();
    expect(el).toBeInstanceOf(DuoScoreElement);
    expect(el.shadowRoot).toBeTruthy();
    expect(el.shadowRoot?.querySelector('.ds-root')).toBeTruthy();
    expect(el.getEditor()).toBeTruthy();
    // Default view is staff notation when no preference or view attribute is set
    expect(el.getView()).toBe('staff');
  });

  it('exposes JS API and forwards CustomEvents', () => {
    const el = makeElement({ view: 'jianpu', lang: 'en', theme: 'light' });
    const changes: unknown[] = [];
    const selectionEvents: unknown[] = [];
    el.addEventListener('change', (event) => changes.push((event as CustomEvent).detail.score));
    el.addEventListener('selectionChange', (event) => selectionEvents.push((event as CustomEvent).detail.selection));

    el.loadScore(
      createEmptyScore({
        tracks: [{ name: 'Melody', notes: [createNote(60, 1), createNote(62, 1), createNote(64, 1)] }],
      }),
    );
    expect(el.getScore()?.tracks[0].notes).toHaveLength(3);
    expect(changes).toHaveLength(1);

    el.setLoopRange(0, 2);
    expect(el.getLoop()).toEqual({ start: 0, end: 2 });
    expect(el.getSelection()).toEqual({ trackIndex: 0, start: 0, end: 2 });
    expect(selectionEvents).toEqual([{ trackIndex: 0, start: 0, end: 2 }]);
    expect(el.getPlayer()?.getLoop()).toEqual({ start: 0, end: 2 });

    el.setView('staff');
    expect(el.getView()).toBe('staff');
    expect(el.shadowRoot?.querySelector('.ds-notehead')).toBeTruthy();

    expect(el.exportJSON()).toContain('"tracks"');
    expect(el.exportMusicXML()).toContain('<score-partwise');
    const midi = el.exportMIDI();
    expect(midi).toBeInstanceOf(Uint8Array);
    expect(String.fromCharCode(...Array.from(midi!.subarray(0, 4)))).toBe('MThd');
    expect(el.exportSVG()).toContain('<svg');
    expect(el.exportScore('svg')).toContain('<svg');
    expect(typeof el.exportPNG).toBe('function');
    expect(typeof el.downloadPNG).toBe('function');
    expect(typeof el.setExternalPlayhead).toBe('function');
    expect(typeof el.attachAudioElement).toBe('function');
    expect(typeof el.setFollowPlayback).toBe('function');
    expect(typeof el.setImportEnabled).toBe('function');
    expect(typeof el.setExportEnabled).toBe('function');
    expect(typeof el.importFile).toBe('function');
  });

  it('supports watermark attributes and API toggle', () => {
    const el = makeElement({ watermark: 'Internal Draft' });
    expect(el.shadowRoot?.querySelector('.ds-watermark')).toBeTruthy();
    expect(el.isWatermarkEnabled()).toBe(true);
    expect(el.getWatermark()).toMatchObject({ text: 'Internal Draft', enabled: true });

    el.setWatermarkEnabled(false);
    expect(el.shadowRoot?.querySelector('.ds-watermark')).toBeNull();
    expect(el.isWatermarkEnabled()).toBe(false);

    el.setAttribute('watermark-enabled', 'true');
    expect(el.shadowRoot?.querySelector('.ds-watermark')).toBeTruthy();

    el.setAttribute('watermark-enabled', 'false');
    expect(el.shadowRoot?.querySelector('.ds-watermark')).toBeNull();

    el.setWatermark({ text: 'Confidential', enabled: true });
    expect(el.shadowRoot?.querySelector('.ds-watermark')).toBeTruthy();
    el.removeAttribute('watermark');
    expect(el.shadowRoot?.querySelector('.ds-watermark')).toBeNull();

    const disabledAttr = makeElement({ watermark: 'Hidden', 'watermark-enabled': 'false' });
    expect(disabledAttr.shadowRoot?.querySelector('.ds-watermark')).toBeNull();
    disabledAttr.setWatermarkEnabled(true);
    expect(disabledAttr.shadowRoot?.querySelector('.ds-watermark')).toBeTruthy();
  });

  it('honors import-enabled and export-enabled attributes', () => {
    const el = makeElement({ 'import-enabled': 'false', 'export-enabled': 'false' });
    expect(el.shadowRoot?.querySelector('[data-action="import"]')).toBeNull();
    expect(el.shadowRoot?.querySelector('[data-action="export"]')).toBeNull();
    expect(el.isImportEnabled()).toBe(false);
    expect(el.isExportEnabled()).toBe(false);
    el.setImportEnabled(true);
    el.setExportEnabled(true);
    expect(el.shadowRoot?.querySelector('[data-action="import"]')).toBeTruthy();
    expect(el.shadowRoot?.querySelector('[data-action="export"]')).toBeTruthy();
    el.setAttribute('export-enabled', 'true');
    expect(el.shadowRoot?.querySelector('[data-action="export"]')).toBeTruthy();
    el.setAttribute('export-enabled', 'false');
    expect(el.shadowRoot?.querySelector('[data-action="export"]')).toBeNull();
  });

  it('honors theme-enabled and language-enabled attributes and methods', () => {
    const el = makeElement({
      theme: 'auto',
      lang: 'auto',
      'theme-enabled': 'false',
      'language-enabled': 'false',
    });
    expect(el.isThemeEnabled()).toBe(false);
    expect(el.isLanguageEnabled()).toBe(false);
    expect(el.shadowRoot?.querySelector('[data-action="theme"]')).toBeNull();
    expect(el.shadowRoot?.querySelector('[data-action="lang"]')).toBeNull();
    el.setAttribute('theme-enabled', 'true');
    el.setAttribute('language-enabled', 'true');
    expect(el.shadowRoot?.querySelector('[data-action="theme"]')).toBeTruthy();
    expect(el.shadowRoot?.querySelector('[data-action="lang"]')).toBeTruthy();
    el.setAttribute('theme-enabled', 'false');
    expect(el.shadowRoot?.querySelector('[data-action="theme"]')).toBeNull();
    el.setAttribute('language-enabled', 'false');
    expect(el.shadowRoot?.querySelector('[data-action="lang"]')).toBeNull();
    el.setThemeEnabled(true);
    el.setLanguageEnabled(true);
    expect(el.isThemeEnabled()).toBe(true);
    expect(el.isLanguageEnabled()).toBe(true);
  });

  it('honors input-method attribute and API', () => {
    const el = makeElement({ view: 'staff', 'input-method': 'jianpu', lang: 'en' });
    expect(el.getInputMethodSetting()).toBe('jianpu');
    expect(el.getInputMethod()).toBe('jianpu');
    expect(el.shadowRoot?.querySelector('[data-action="input-method"]')).toBeTruthy();
    expect((el.shadowRoot?.querySelector('[data-action="input-method"]') as HTMLSelectElement).value).toBe('jianpu');

    el.setInputMethod('staff');
    expect(el.getInputMethodSetting()).toBe('staff');
    expect(el.getInputMethod()).toBe('staff');

    el.setAttribute('input-method', 'auto');
    expect(el.getInputMethodSetting()).toBe('auto');
    expect(el.getInputMethod()).toBe('staff');
    el.setAttribute('view', 'jianpu');
    expect(el.getInputMethod()).toBe('jianpu');
    el.setAttribute('view', 'staff');
    expect(el.getInputMethod()).toBe('staff');

    const muted = makeElement({ 'input-sound': 'false' });
    expect(muted.isInputSoundEnabled()).toBe(false);
    expect(muted.shadowRoot?.querySelector('[data-action="input-sound"]')?.getAttribute('aria-pressed')).toBe('false');
    muted.setInputSound(true);
    expect(muted.isInputSoundEnabled()).toBe(true);
    expect(muted.shadowRoot?.querySelector('[data-action="input-sound"]')?.getAttribute('aria-pressed')).toBe('true');
    muted.setAttribute('input-sound', 'true');
    expect(muted.isInputSoundEnabled()).toBe(true);
    muted.setAttribute('input-sound', 'false');
    expect(muted.isInputSoundEnabled()).toBe(false);
  });

  it('supports zoom attributes and methods', () => {
    const el = makeElement({ zoom: '1.5', lang: 'en' });
    const root = el.shadowRoot?.querySelector('.ds-root') as HTMLElement;
    expect(el.getZoom()).toBe(1.5);
    expect(el.getZoomPercent()).toBe(150);
    expect(root.getAttribute('data-zoom')).toBe('150');

    el.setAttribute('zoom', '0.75');
    expect(el.getZoom()).toBe(0.75);
    expect(el.getZoomPercent()).toBe(75);
    expect(root.getAttribute('data-zoom')).toBe('75');

    el.setZoom(2);
    expect(el.getZoom()).toBe(2);
    expect(root.getAttribute('data-zoom')).toBe('200');
  });

  it('reflects attributes including readonly and theme', () => {
    const el = makeElement({ readonly: 'true', theme: 'dark', lang: 'zh', view: 'staff' });
    const root = el.shadowRoot?.querySelector('.ds-root') as HTMLElement;
    expect(root.getAttribute('data-readonly')).toBe('true');
    expect(root.getAttribute('data-duoscore-theme')).toBe('dark');
    expect(el.shadowRoot?.querySelector('[data-action="key"]')).toBeNull();
    expect(el.shadowRoot?.querySelector('[data-action="play"] .ds-btn-label')?.textContent).toBe('播放');

    el.removeAttribute('readonly');
    expect(el.shadowRoot?.querySelector('[data-action="key"]')).toBeTruthy();

    el.setAttribute('theme', 'light');
    expect(root.getAttribute('data-duoscore-theme')).toBe('light');

    el.setAttribute('lang', 'en');
    expect(el.getEditor()?.getLanguage()).toBe('en');
  });

  it('supports shadow="false" light DOM fallback with scoped classes', () => {
    const el = makeElement({ shadow: 'false' });
    expect(el.shadowRoot).toBeNull();
    expect(el.querySelector('.ds-root')).toBeTruthy();
    expect(document.getElementById('duoscore-editor-style')).toBeTruthy();
    expect(el.querySelector('[data-note-index]') ?? el.querySelector('.ds-root')).toBeTruthy();
  });

  it('loads a score from src attribute', async () => {
    const json = JSON.stringify(createEmptyScore({ tracks: [{ name: 'M', notes: [createNote(67, 1)] }] }));
    const fetchMock = vi.fn(async () => new Response(json, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const el = makeElement({ src: '/scores/test.json', lang: 'en', theme: 'light' });
    await flush();
    await flush();
    expect(fetchMock).toHaveBeenCalledWith('/scores/test.json');
    expect(el.getScore()?.tracks[0].notes[0].pitch).toBe(67);
    const loaded = vi.fn();
    el.addEventListener('load', loaded);
    await el.reload();
    expect(el.getScore()?.tracks[0].notes).toHaveLength(1);
    expect(loaded).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it('bridges commands and events to a parent window via postMessage', () => {
    const el = makeElement({ lang: 'en', theme: 'light' });
    el.setAttribute('src', '');
    const postMessage = vi.fn();
    const parentWindow = window as unknown as { parent: Window };
    const originalParent = parentWindow.parent;
    let parentWindowObj: Window | null = null;
    try {
      parentWindowObj = Object.create(window) as Window;
      parentWindowObj.postMessage = postMessage as unknown as Window['postMessage'];
      Object.defineProperty(window, 'parent', { value: parentWindowObj, configurable: true });
    } catch {
      /* ignore if not configurable */
    }
    const detach = attachIframeBridge(el);
    el.loadScore(createEmptyScore({ tracks: [{ name: 'M', notes: [createNote(60, 1), createNote(62, 1)] }] }));
    expect(postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ source: 'duoscore', type: 'duoscore:change' }),
      '*',
    );

    const reply = vi.fn();
    const event = new MessageEvent('message', {
      data: { type: 'duoscore:setLoop', start: 0, end: 2 },
      source: { postMessage: reply } as unknown as Window,
    });
    window.dispatchEvent(event);
    expect(el.getLoop()).toEqual({ start: 0, end: 2 });
    expect(reply).toHaveBeenCalledWith(expect.objectContaining({ ok: true, source: 'duoscore' }), '*');

    detach();
    try {
      Object.defineProperty(window, 'parent', { value: originalParent, configurable: true });
    } catch {
      /* ignore */
    }
  });

  it('cleans up on disconnect and remounts', () => {
    const el = makeElement();
    el.loadScore(createEmptyScore({ tracks: [{ name: 'M', notes: [createNote(60, 1)] }] }));
    expect(el.getEditor()).toBeTruthy();
    el.remove();
    expect(el.getEditor()).toBeNull();
    document.body.appendChild(el);
    expect(el.getEditor()).toBeTruthy();
  });
});
