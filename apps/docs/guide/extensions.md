# Extensions & `Score.extensions`

DuoScore uses an **open-core extension model**: the base `@duoscore/*` packages stay under MITNC-1.0 and provide generic extension points, while advanced features (for example a commercial **Studio** package) can live in a separate package with its own license and register through the base extension API.

The extension system is intentionally content-agnostic: the base packages validate, clone, serialize and preserve extension data, and provide hooks for UI, SVG overlays and reversible score updates. They do not interpret any extension's payload.

## Data specification (`Score.extensions`)

Extension data can be attached at three levels:

- `Score.extensions?: ExtensionMap`
- `Track.extensions?: ExtensionMap`
- `Note.extensions?: ExtensionMap`

Each map is keyed by a **globally unique extension namespace**, and each value is a versioned record:

```ts
interface ExtensionRecord<T extends JsonValue = JsonValue> {
  /** Extension-owned schema version (non-empty string or finite number). */
  version: string | number;
  /** Extension-owned JSON payload. */
  data: T;
  /** Optional JSON metadata; not interpreted by the base package. */
  meta?: JsonObject;
}

type ExtensionMap = Record<string, ExtensionRecord>;
```

### Namespace IDs

- Pattern: `^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$`
- Max length: 64 characters
- Examples: `studio`, `com.example.studio`, `acme-studio`
- Invalid: `Studio`, `Bad Namespace`, `../escape`, empty string

Choose an ID owned by your extension or organisation (for example a reverse-domain prefix) and use the same ID in `Score.extensions`, `RenderExtension.id` and `EditorExtension.id`.

### JSON-only payloads

`data` and `meta` must be plain JSON values:

- Allowed: `null`, booleans, finite numbers, strings, arrays, plain objects
- Rejected: `undefined` values are omitted during object serialization, while functions, symbols, `BigInt`, `NaN`, `Infinity`, class instances, `Date`/`Map`/`Set` and circular references throw `ExtensionFormatError`

Unknown keys on the record envelope (`version` / `data` / `meta` only) are rejected so the format stays predictable. The base package deep-clones and round-trips all extension payloads on `validateScore()`, `scoreFromJSON()`, `cloneScore()`, `cloneNote()` and `cloneTrack()` without inspecting `data`.

```json
{
  "key": 0,
  "timeSignature": [4, 4],
  "tempo": 96,
  "extensions": {
    "studio": {
      "version": 1,
      "data": {
        "dynamics": [{ "beat": 0, "mark": "mf" }],
        "rehearsalMarks": [{ "measure": 1, "text": "A" }]
      }
    }
  },
  "tracks": [
    {
      "name": "Melody",
      "extensions": {
        "com.example.arranger": { "version": "1.0.0", "data": { "layout": "wide" } }
      },
      "notes": [
        {
          "pitch": 60,
          "duration": 1,
          "extensions": {
            "studio": { "version": 1, "data": { "articulation": "staccato" } }
          }
        }
      ]
    }
  ]
}
```

### Preservation and boundaries

- JSON import/export (`scoreToJSON`, `scoreFromJSON`, `validateScore`, `cloneScore`) preserves extension data at all three levels.
- Editor undo/redo, copy/paste and score mutations preserve extension records because they clone `Note` / `Score` via the core helpers.
- Pitch transposition shifts `pitch` values but leaves extension payloads untouched; an extension that stores absolute pitches or beat positions must update its own payload through a command.
- MusicXML / MIDI import and export currently do **not** serialize extension payloads; they remain part of the DuoScore JSON document only.
- Invalid extension data throws `ExtensionFormatError` directly from helpers, or `ScoreFormatError` when validating a score document.

### Core helpers

```ts
import {
  EXTENSION_NAMESPACE_PATTERN,
  ExtensionFormatError,
  cloneExtensionMap,
  deleteExtension,
  getExtensionData,
  getExtensionRecord,
  isValidExtensionNamespace,
  listExtensionNamespaces,
  setExtension,
  validateExtensionMap,
} from '@duoscore/core';

setExtension(score, 'studio', 1, { dynamics: [{ beat: 0, mark: 'mf' }] });
getExtensionData(score, 'studio'); // deep clone of data
getExtensionRecord(score, 'studio'); // deep clone of { version, data, meta? }
deleteExtension(score, 'studio');
```

## Render extension hooks (`@duoscore/render`)

`RenderOptions.extensions` accepts an array of overlay renderers. Each renderer receives the final layout (including note and measure boxes) and returns SVG markup appended after core notation inside a `<g class="ds-extension-layer" data-extension="…">` wrapper:

```ts
import { renderScore, type RenderExtension } from '@duoscore/render';

const studioLayer: RenderExtension = {
  id: 'studio',
  render(context) {
    // context.score, context.view, context.width/height
    // context.notes: NoteBox[]     ({ index, x, y, measureIndex, systemIndex })
    // context.measures: MeasureBox[] ({ index, x, y, width, height, systemIndex, startBeat, endBeat })
    // context.extension: score.extensions?.['studio']
    return context.measures.map((measure) => `<text x="${measure.x + 6}" y="${measure.y + 14}">…</text>`).join('');
  },
};

const svg = renderScore(score, { view: 'staff', extensions: [studioLayer] });
```

Overlay errors are isolated: a throwing renderer is skipped and core notation still renders. Use `context.options` for current view options (`cursor`, `activeNote`, `selection`, theme via tokens, etc.) and the CSS variables `--_ds-*` / `--duoscore-*` for colors so marks follow light/dark themes.

`renderWithLayout(score, options)` returns `{ result, notes, measures }`, so tooling can also inspect the same layout without rendering markup.

## Editor extension API (`@duoscore/editor`)

Register extensions through `createEditor`:

```ts
import { createEditor, type EditorExtension } from '@duoscore/editor';

const studio: EditorExtension = {
  id: 'studio',
  name: 'DuoScore Studio',
  version: 1,
  activate(api) {
    api.addStyles('.studio-panel { display: flex; gap: 6px; }');

    api.registerPanel({
      id: 'inspector',
      mount(container) {
        container.innerHTML = '<div class="studio-panel">Studio inspector</div>';
      },
      update(api) {
        // called whenever toolbar/score state syncs
      },
    });

    api.registerToolbarAction({
      id: 'dynamics',
      label: 'Dynamics',
      type: 'toggle',
      pressed: () => Boolean(api.getScore().extensions?.['studio']),
      onActivate: () => {
        api.updateScore('Add dynamic mark', (draft) => {
          draft.extensions = {
            ...(draft.extensions ?? {}),
            studio: { version: 1, data: { dynamics: [{ beat: 0, mark: 'mf' }] } },
          };
        });
      },
    });
  },
  render(context) {
    return `<text class="studio-dynamic" x="12" y="${context.height - 12}">mf</text>`;
  },
};

const editor = createEditor({
  container,
  score,
  extensions: [studio],
});
```

### `EditorExtension`

| Field                       | Description                                                                                                                                                                                                                                                                 |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                        | Namespace id validated with `isValidExtensionNamespace`; must be unique per editor                                                                                                                                                                                          |
| `name` / `version`          | Optional metadata for host UI and diagnostics                                                                                                                                                                                                                               |
| `activate(api)`             | Called once when attached; may return a cleanup function                                                                                                                                                                                                                    |
| `render(context)`           | Optional SVG overlay renderer, same context as render extensions                                                                                                                                                                                                            |
| `playback(events, context)` | Optional playback transformer: receives base sounding events (`noteIndex`, `noteIndices`, `pitch`, `startBeat`, `durationBeats`, `endBeat`, optional `velocity`, `gracePitch`) and returns performed events. Errors are isolated via `extensionError` (`phase: 'playback'`) |

### `EditorExtensionApi`

| Member                                        | Description                                                                                                                     |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `editor`                                      | The underlying `DuoScoreEditor` instance                                                                                        |
| `extensionId`                                 | This extension's namespace id                                                                                                   |
| `updateScore(label, update)`                  | Mutates a cloned `Score` draft inside a reversible command (no-op in read-only mode); the update may return a replacement score |
| `executeCommand(command)`                     | Executes any `@duoscore/core` `Command` through the editor history (no-op in read-only mode)                                    |
| `registerToolbarAction(action)`               | Adds a button/toggle to the toolbar extension group; returns an unregister function                                             |
| `registerPanel(panel)`                        | Mounts a DOM panel above the score; returns an unregister function                                                              |
| `addStyles(css)`                              | Injects scoped CSS into Shadow DOM / document head; returns cleanup                                                             |
| `getScore()` / `getView()` / `getSelection()` | Read current editor state                                                                                                       |
| `getActiveNoteIndex()`                        | Active edited note index (`cursor - 1`) or `null`                                                                               |
| `translate(key, params?)`                     | Use the editor's current language catalog                                                                                       |
| `refresh()`                                   | Re-render the overlay and sync toolbar/panels                                                                                   |
| `onDispose(cleanup)`                          | Register cleanup (runs on editor destroy or when removed)                                                                       |

Toolbar actions have a stable hook `[data-action="ext:<extensionId>:<actionId>"]` and `data-extension-id`. Panels render inside `[data-role="extension-panels"]` with `data-extension-panel="<panelId>"`. All extension callbacks are error-isolated and reported through the editor `extensionError` event (`{ extensionId, phase, error }`) and `onExtensionError` config callback.

### Lifecycle & cleanup

- Extensions activate before the first toolbar/score render, so their toolbar actions, styles and render overlays are present immediately.
- Return a cleanup function from `activate()`, or register cleanups through `api.onDispose()` / panel mount cleanup; all run on `editor.destroy()`.
- Toolbar `hidden()` / `disabled()` / `pressed()` callbacks and panel `update()` run on toolbar syncs, so extension UI can react to selection, cursor and score changes.
- Extension text can use `api.translate()`; add your own translation catalog or render extension-localized text based on `api.editor.getLanguage()`.

### Runtime registration

```ts
const uninstall = editor.registerExtension(extension);
editor.getExtensions(); // active namespace ids
editor.unregisterExtension('studio');
uninstall();
```

`registerExtension()` activates the extension immediately and returns an idempotent uninstall function; `unregisterExtension()` removes its toolbar actions, panels, styles and render overlay. `EXTENSION_API_VERSION` (`1`) is the version of this extension contract.

### Licensing boundary

The extension API and `Score.extensions` specification are part of the MITNC-1.0 base. A commercial Studio package can live in a separate repository/package under its own commercial license, depend on `@duoscore/*`, register through `extensions: [studio()]`, and keep its feature code outside the MITNC base.

## Plugin manager & marketplace (`@duoscore/plugins`)

Plugins are packaged with a JSON manifest and loaded at runtime by `@duoscore/plugins`. The official marketplace lives at **https://duoscore.codists.space/marketplace/**.

```json
{
  "id": "duoscore.ornaments",
  "name": "Ornaments & Articulations",
  "version": "0.1.0",
  "apiVersion": 1,
  "entry": "./duoscore.ornaments/index.js",
  "sha256": "…",
  "license": "MITNC-1.0",
  "official": true,
  "capabilities": ["score:read", "score:write", "render:overlay", "ui:toolbar", "ui:panel", "styles"],
  "compatibility": { "editor": ">=0.2.4" },
  "locales": { "zh": { "name": "装饰音与演奏法记号", "description": "…" } }
}
```

A plugin module exports an `EditorExtension`, or a factory `createExtension(context)` (named or default export). The manager resolves relative `entry` URLs against the registry URL, verifies `sha256` when provided, checks `apiVersion` / editor version compatibility, and registers the extension into the editor:

```ts
import { createPluginManager } from '@duoscore/plugins';

const plugins = createPluginManager({
  editor,
  registryUrl: 'https://duoscore.codists.space/marketplace/plugins/registry.json',
  editorVersion: '0.2.4',
  storage: localStorage,
});

await plugins.fetchRegistry();
const installed = await plugins.restoreInstalled(); // loads persisted installed ids
await plugins.install('duoscore.ornaments');
await plugins.uninstall('duoscore.ornaments');
plugins.destroy();
```

Installed ids persist under `duoscore.marketplace.installed.v1`. Registry format: `{ "version": 1, "plugins": PluginManifest[] }`. Exports include `validatePluginManifest`, `validatePluginRegistry`, `fetchPluginRegistry`, `checkPluginCompatibility`, `satisfiesVersionRange`, `resolvePluginEntry`, `verifyPluginSha256`, `loadPluginModule`, `extensionFromPluginModule`, `createPluginManager`.

Official plugins:

- `@duoscore/plugin-ornaments` (`duoscore.ornaments`) — articulations (staccato, tenuto, accent, marcato), ornaments (trill, mordent, turn) and slurs, stored under `note.extensions['duoscore.ornaments']`.
- `@duoscore/plugin-pitch` (`duoscore.pitch`) — accidentals (sharp, flat, natural, double sharp, double flat), octave markings (8va, 8vb, 15ma, 15mb) and explicit pitch spelling via `note.spelling`, stored under `note.extensions['duoscore.pitch']`.
- `@duoscore/plugin-duration` (`duoscore.duration`) — double dots, fermatas, tremolo slashes and tie controls, stored under `note.extensions['duoscore.duration']`.

All three render in both staff and jianpu views and include reversible toolbar/panel actions. Their performance markings are also applied during playback (`EditorExtension.playback`): articulations (staccato/tenuto/accent/marcato), ornaments (trill/mordent/turn using the current key and accidentals), legato slurs, octave marks (`8va`/`8vb`/`15ma`/`15mb`), fermatas and tremolo. Disable this with `performExtensions: false`, `editor.setPerformExtensions(false)`, or the toolbar **Ext. playback** toggle when playback transformers are present. MIDI export follows the same enabled performance transform, while MusicXML keeps the notated score data.
