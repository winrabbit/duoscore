# Vanilla JS / npm integration

`@duoscore/editor` is compiled to ESM + CJS with TypeScript declarations and has no framework peer dependencies.

```bash
pnpm add @duoscore/editor @duoscore/core
```

## Minimal setup

```html
<div id="score" style="max-width: 960px"></div>

<script type="module">
  import { createEditor } from '@duoscore/editor';
  import { createDemoScore } from '@duoscore/core';

  const editor = createEditor({
    container: document.querySelector('#score'),
    score: createDemoScore(),
    view: 'jianpu',
    lang: 'auto',
    theme: 'auto',
  });

  editor.on('change', (score) => {
    localStorage.setItem('my-score', JSON.stringify(score));
  });

  editor.on('selectionChange', (selection) => {
    console.log('selection changed', selection);
  });

  // Programmatic control
  editor.setLoopRange(0, 4);
  editor.play();
</script>
```

## Loading and exporting

```ts
import { scoreFromJSON, scoreToJSON } from '@duoscore/core';

// Restore from localStorage
const saved = localStorage.getItem('my-score');
if (saved) editor.loadScore(scoreFromJSON(saved));

// Persist
button.addEventListener('click', () => {
  const json = scoreToJSON(editor.getScore(), true);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: 'score.json' });
  a.click();
  URL.revokeObjectURL(url);
});
```

## Read-only showcase

```ts
createEditor({ container, score, readonly: true, theme: 'auto' });
```

Read-only mode hides editing controls (key, meter, tempo, duration, lyrics, undo, etc.) while keeping the playback bar, view switch, language/theme toggles, click-to-seek and drag-to-loop selection.

## Multiple editors

Each editor instance is independent. Styles are injected once per document (light DOM) or isolated inside each Shadow DOM host (`shadow: true`). Use `editor.destroy()` when removing a widget.

## Cleanups and events

`editor.on(event, handler)` returns an unsubscribe function; `destroy()` removes all listeners, observer hooks and the mounted DOM. See the [editor API](../api/editor) for the full method and event list.

## Bundlers

All packages ship tree-shakable ESM (`sideEffects: false` for core/render/player/editor/io). Typical Vite/webpack/Rollup setups need no extra configuration.
