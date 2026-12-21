# @duoscore/embed

The zero-build integration package: a `<duoscore-editor>` Web Component plus a minified IIFE bundle (`dist/duoscore.min.js`) that bundles core, render, player and editor. Loading the script registers the custom element automatically. Theme and i18n helpers are re-exported for convenience.

```html
<script src="https://cdn.jsdelivr.net/npm/@duoscore/embed@latest/dist/duoscore.min.js"></script>

<duoscore-editor view="jianpu" lang="auto" theme="auto" readonly="false" src="/scores/demo.json"></duoscore-editor>
```

When loaded as an ES module, the package also exports `DuoScoreElement`, `defineDuoscoreElement`, `createEditor`, `createTranslator`, `resolveLanguage`, `resolveTheme`, `render`, `renderScore` and the preference helpers. The IIFE attaches a global `DuoScore`.

## Attributes

| Attribute            | Values                               | Default                             | Notes                                                                                         |
| -------------------- | ------------------------------------ | ----------------------------------- | --------------------------------------------------------------------------------------------- |
| `view`               | `auto` \| `jianpu` \| `staff`        | `auto` (saved choice, else `staff`) | Reflected live; toolbar switches persist to `localStorage`                                    |
| `input-method`       | `auto` \| `jianpu` \| `staff`        | `auto` (follows view)               | `jianpu` uses 1–7; `staff` uses C D E F G A B (C4 = 60); toolbar selection persists           |
| `input-sound`        | `true` \| `false`                    | `true` (or stored preference)       | Play a short preview sound when entering/repitching notes                                     |
| `perform-extensions` | `true` \| `false`                    | `true`                              | Apply plugin playback transforms (ornaments, octave marks, fermata, tremolo)                  |
| `zoom`               | number `0.5`–`2`                     | `1` (or stored preference)          | Score zoom factor (`1` = 100%); changing it after mount updates the live editor               |
| `lang`               | `auto` \| `en` \| `zh`               | `auto`                              | `auto` lets the visitor switch from the toolbar and remembers via localStorage                |
| `theme`              | `auto` \| `light` \| `dark`          | `auto`                              | Explicit values force the theme and hide the toggle                                           |
| `readonly`           | `true` / `false` / boolean attribute | `false`                             | `readonly=""` or `readonly="true"` enables; `readonly="false"` disables                       |
| `src`                | URL                                  | —                                   | Fetches JSON and calls `loadScore`; emits `load` or `loaderror`, sets `data-error` on failure |
| `rate`               | number                               | `1`                                 | Playback rate                                                                                 |
| `width`              | number                               | measured                            | Fallback layout width before the container is measured                                        |
| `shadow`             | `true` \| `false`                    | `true`                              | Read once on connect. `shadow="false"` renders scoped `.ds-*` light DOM instead of Shadow DOM |
| `autofocus`          | boolean attribute                    | off                                 | Focus the score surface on mount                                                              |
| `watermark`          | text                                 | —                                   | Optional watermark text; omit to disable                                                      |
| `watermark-enabled`  | `true` \| `false`                    | `true`                              | Independently show/hide the configured watermark                                              |
| `import-enabled`     | `true` \| `false`                    | `true`                              | Show/hide the Import button and allow `importFile()`                                          |
| `export-enabled`     | `true` \| `false`                    | `true`                              | Show/hide the Export menu and allow browser downloads                                         |
| `theme-enabled`      | `true` \| `false`                    | `true`                              | Enable light/dark switching; when `false` follows system color scheme                         |
| `language-enabled`   | `true` \| `false`                    | `true`                              | Enable language switching; when `false` follows browser/system language                       |

Changing `view`, `input-method`, `input-sound`, `perform-extensions`, `zoom`, `lang`, `theme`, `readonly`, `rate`, `src`, `watermark`, `watermark-enabled`, `import-enabled`, `export-enabled`, `theme-enabled` or `language-enabled` after connection updates the live editor.

## Methods

```js
const el = document.querySelector('duoscore-editor');

el.loadScore(scoreOrJson);   // object or JSON string
el.getScore();               // Score | null
el.setTitle('Song name');
el.setComposer('Composer / arranger');
el.setWatermark('Internal Draft');       // string | { text, enabled, opacity, fontSize, angle, color } | null
el.setWatermarkEnabled(false);           // hide without removing the watermark config
el.setWatermarkEnabled(true);            // show again
el.getWatermark();                       // { text, enabled, ... } | null
el.isWatermarkEnabled();                 // boolean
el.attachAudioElement(audioElement, { offsetSeconds: 0, tempo: 96 }); // follow external audio
el.setExternalPlayhead({ noteIndex: 4 }); // custom external clock highlight
el.setExternalPlayhead({ playing: false }); // clear external highlight
el.setFollowPlayback(true);              // auto-scroll to the playing note
el.scrollToNote(4);                      // manually scroll a note into view
el.setImportEnabled(false);              // hide Import toolbar button; importFile returns false
el.setExportEnabled(false);              // hide Export menu; download methods are disabled
el.setThemeEnabled(false);               // hide theme switch; follow system prefers-color-scheme
el.setLanguageEnabled(false);            // hide language switch; follow browser/system language
el.importFile(file);                     // import .json / .musicxml / .xml / .mid / .midi
el.exportScore('json');      // 'json' | 'musicxml' | 'midi' | 'svg' | 'png' | 'pdf' (png/pdf return a Promise)
el.exportJSON();             // string
el.exportMusicXML();         // string
el.exportMIDI();             // Uint8Array
el.exportSVG();              // string
el.exportPNG();              // Promise<Uint8Array>
el.exportPDF();              // Promise<Uint8Array>
el.downloadScore('png');     // triggers a browser download (json / musicxml / midi / svg / png / pdf)
el.downloadSVG();
el.downloadPNG();
el.downloadPDF();            // same as downloadScore('pdf')
el.play(fromNoteIndex?);
el.pause();
el.stop();
el.togglePlay();
el.setLoopRange(8, 16);      // note indices, end exclusive
el.clearLoop();
el.getLoop();                // { start, end } | null
el.setSelection(sel); el.getSelection(); el.clearSelection();
el.setView('staff'); el.getView();
el.setInputMethod('staff'); el.setInputMethod('auto'); // 'auto' | 'jianpu' | 'staff'
el.getInputMethod(); el.getInputMethodSetting();       // effective method / configured setting
el.setInputSound(false); el.isInputSoundEnabled();      // toggle note-input preview sound
el.setPerformExtensions(false); el.isPerformExtensionsEnabled(); // ignore plugin playback marks
el.setZoom(1.25); el.getZoom(); el.getZoomPercent();   // zoom score surface (0.5–2, 1 = 100%)
el.setLang('zh'); el.setLanguage('zh');
el.setTheme('dark');
el.setReadonly(true);
el.setRate(1.5);
el.undo(); el.redo();
el.reload();                 // re-fetch src
el.getPlayer();              // ScorePlayer | null
el.getEditor();              // DuoScoreEditor | null
```

If `loadScore` is called before the element is connected, the score is kept and used when mounting.

## Events

The element re-dispatches editor events as bubbling, composed `CustomEvent`s. Payload is under `event.detail`:

| Event                             | `detail`                               |
| --------------------------------- | -------------------------------------- |
| `change`                          | `{ score }`                            |
| `selectionChange`                 | `{ selection }`                        |
| `playStateChange`                 | `{ playing }`                          |
| `loopChange`                      | `{ loop }`                             |
| `loop`                            | `{ iteration }`                        |
| `viewChange`                      | `{ view }`                             |
| `themeChange`                     | `{ theme }`                            |
| `languageChange`                  | `{ lang }`                             |
| `cursorChange`                    | `{ cursor }`                           |
| `playhead`                        | `{ noteIndex }`                        |
| `rateChange`                      | `{ rate }`                             |
| `play` / `pause` / `stop` / `end` | `{}`                                   |
| `load`                            | `{ score }` after `src` fetch succeeds |
| `loaderror`                       | `{ error }`                            |

```js
el.addEventListener('change', (event) => save(event.detail.score));
el.addEventListener('selectionChange', (event) => {
  console.log(event.detail.selection); // { trackIndex, start, end } | null
});
```

## Shadow DOM & styling override

By default the editor lives in an open Shadow DOM with its own `<style data-duoscore-style>`. Host page CSS cannot accidentally break the editor, and editor CSS cannot leak out. Brand colours still flow in through inherited `--duoscore-*` custom properties:

```css
duoscore-editor {
  --duoscore-accent: #2563eb;
  --duoscore-accent-hover: #1d4ed8;
  --duoscore-accent-soft: #dbeafe;
  --duoscore-accent-contrast: #ffffff;
  display: block;
  max-width: 960px;
}

/* When Shadow DOM is undesired (old browsers / global font inheritance): */
/* <duoscore-editor shadow="false"> */
```

## `src` loading

```html
<duoscore-editor src="/scores/ode.json" view="staff" theme="light"></duoscore-editor>
<script>
  document.querySelector('duoscore-editor').addEventListener('loaderror', (e) => {
    console.error('Could not load score', e.detail.error);
  });
</script>
```

The fetched JSON is validated with `scoreFromJSON`; invalid data fires `loaderror` and never throws an unhandled rejection.

## Bundle

- `dist/duoscore.min.js` — IIFE, minified, browser target ES2020, global `DuoScore`, auto-defines `@duoscore/editor`.
- `dist/index.js` / `dist/index.cjs` / `dist/index.d.ts` — npm ESM/CJS entry that keeps `@duoscore/*` dependencies external.
- Served from npm via jsDelivr/unpkg (`unpkg` and `jsdelivr` fields point at `dist/duoscore.min.js`).

## iframe embedding

For CMS environments where scripts cannot be injected directly, host a small page containing the Web Component and bridge its API/events with `postMessage`. See the [iframe & postMessage guide](../integrations/iframe).
