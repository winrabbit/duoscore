# Web Component & CDN integration

The fastest path: one script tag, one custom element, no build tools.

## 1. Add the script

```html
<script src="https://cdn.jsdelivr.net/npm/@duoscore/embed@latest/dist/duoscore.min.js"></script>
```

The bundle self-registers `<duoscore-editor>` and exposes a global `DuoScore` object. Unpkg works too: `https://unpkg.com/@duoscore/embed@latest/dist/duoscore.min.js`.

## 2. Place the element

```html
<duoscore-editor view="jianpu" lang="auto" theme="auto" readonly="false" src="/scores/demo.json"> </duoscore-editor>
```

Or leave out `src` and load JSON from JavaScript:

```html
<duoscore-editor id="editor" view="jianpu" lang="auto" theme="auto"></duoscore-editor>
<script>
  const el = document.getElementById('editor');
  el.loadScore({
    key: 0,
    timeSignature: [4, 4],
    tempo: 100,
    tracks: [
      {
        name: 'Melody',
        notes: [
          { pitch: 60, duration: 1, lyric: 'Do' },
          { pitch: 62, duration: 1, lyric: 'Re' },
        ],
      },
    ],
  });
</script>
```

## 3. Control it with JavaScript

```js
const el = document.querySelector('duoscore-editor');

el.play();
el.pause();
el.stop();
el.setLoopRange(8, 16); // note indices [8, 16)
el.play();

// Read/export
const score = el.getScore();
el.loadScore(score);

// Listen for edits and selection changes
el.addEventListener('change', (event) => {
  // event.detail.score
  save(event.detail.score);
});

el.addEventListener('selectionChange', (event) => {
  // event.detail.selection: { trackIndex, start, end } | null
});

el.addEventListener('playhead', (event) => {
  // event.detail.noteIndex: number | null
});
```

All methods and events are documented in the [@duoscore/embed API reference](../api/embed).

## Attributes

`view`, `input-method`, `input-sound`, `perform-extensions`, `zoom`, `lang`, `theme`, `readonly`, `src`, `rate`, `width`, `shadow`, `autofocus`, `watermark`, `watermark-enabled`, `import-enabled`, `export-enabled`, `theme-enabled`, `language-enabled`. They are observed: changing them after mount updates the live editor (except `shadow`, read once at connect). `input-method` accepts `auto` (follows view), `jianpu` (1–7) or `staff` (C D E F G A B); `input-sound="false"` mutes note-input preview tones; `perform-extensions="false"` ignores plugin performance marks during playback; `zoom` accepts `0.5`–`2` (`1` = 100%).

## Style isolation and branding

By default the editor mounts in an open Shadow DOM. Host CSS cannot break it, and its styles cannot leak into the host page. Override the shared design tokens on the element or any ancestor:

```css
duoscore-editor {
  display: block;
  max-width: 960px;
  border-radius: 16px;
  --duoscore-accent: #2563eb;
  --duoscore-accent-hover: #1d4ed8;
  --duoscore-accent-soft: #dbeafe;
  --duoscore-accent-contrast: #ffffff;
  --duoscore-selection: #bfdbfe;
  --duoscore-playhead: #f59e0b;
  --duoscore-playhead-soft: #fef3c7;
}
```

### `shadow="false"` fallback

If your environment has issues with Shadow DOM (or you need global fonts/event behaviour), set:

```html
<duoscore-editor shadow="false"></duoscore-editor>
```

In this mode the editor appends scoped `.ds-*` markup directly to the element and injects its stylesheet once into `document.head` (all selectors are namespaced with `.ds-`). The element API is identical.

## Preferences & SSR notes

- `lang="auto"` and `theme="auto"` follow the visitor's stored choice (`localStorage` keys `duoscore.lang` / `duoscore.theme`), then browser language / `prefers-color-scheme`; `view="auto"` and `input-method="auto"` follow stored `duoscore.view` / `duoscore.inputMethod` choices, with input method defaulting to the active view.
- The bundle is browser-only; it must be loaded on the client.
- Size: the minified IIFE bundle (all runtime included, no external requests) is well under the 150 KB gzip target.

## Without CDN (self-hosted)

Copy `node_modules/@duoscore/embed/dist/duoscore.min.js` into your static assets and reference it locally — useful for CSP-restricted or offline environments.
