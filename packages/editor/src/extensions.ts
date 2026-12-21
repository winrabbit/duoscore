import type { Command, Selection, Score, ViewMode } from '@duoscore/core';
import type { PlaybackContext, PlaybackEvent } from '@duoscore/player';
import type { RenderExtensionContext } from '@duoscore/render';
import type { DuoScoreEditor } from './editor';

/** Version of the editor extension contract; manifests/plugins declare this value. */
export const EXTENSION_API_VERSION = 1;

/** Declarative toolbar button contributed by an extension. */
export interface ExtensionToolbarAction {
  /** Action id unique within the owning extension. */
  id: string;
  /** Visible button label; evaluated on every toolbar sync when a function. */
  label: string | (() => string);
  /** Tooltip / aria-label; defaults to the evaluated label. */
  title?: string | (() => string);
  /** Optional raw SVG/HTML icon markup rendered before the label (trusted extension content). */
  icon?: string;
  /** `'toggle'` exposes `aria-pressed` based on `pressed()`. Defaults to `'button'`. */
  type?: 'button' | 'toggle';
  /** Sort order inside the extension actions group (default 0). */
  order?: number;
  /** Hide the action button when true. */
  hidden?: () => boolean;
  /** Disable the action button when true. */
  disabled?: () => boolean;
  /** Pressed state for `type: 'toggle'`. */
  pressed?: () => boolean;
  onActivate: () => void;
}

/** A DOM panel mounted by an extension (for example a Studio property inspector). */
export interface ExtensionPanel {
  /** Panel id unique within the owning extension. */
  id: string;
  /** Called once when the panel is registered; return a cleanup function or use `api.onDispose`. */
  mount(container: HTMLElement, api: EditorExtensionApi): void | (() => void);
  /** Called on editor toolbar/score refreshes so the panel can sync with state. */
  update?(api: EditorExtensionApi): void;
}

/** Capability object passed to `EditorExtension.activate()`. */
export interface EditorExtensionApi {
  readonly editor: DuoScoreEditor;
  readonly extensionId: string;
  /** Execute a core `Command` through the editor undo/redo history (no-op in read-only mode). */
  executeCommand(command: Command): void;
  /** Mutate a cloned score inside a reversible command (no-op in read-only mode). */
  updateScore(label: string, update: (draft: Score) => void | Score): void;
  /** Contribute a toolbar action; returns an unregister function. */
  registerToolbarAction(action: ExtensionToolbarAction): () => void;
  /** Mount a panel above the score; returns an unregister function. */
  registerPanel(panel: ExtensionPanel): () => void;
  /** Add scoped CSS to the editor root (Shadow DOM when available); returns a cleanup function. */
  addStyles(css: string): () => void;
  getScore(): Score;
  getView(): ViewMode;
  getSelection(): Selection | null;
  /** Active edited note index (`cursor - 1`), or null when no edited note is active / read-only. */
  getActiveNoteIndex(): number | null;
  translate(key: string, params?: Record<string, string | number>): string;
  /** Re-render the score overlay and sync toolbar/panels without mutating the score. */
  refresh(): void;
  /** Register cleanup (including editor destroy); returns an idempotent cleanup remover. */
  onDispose(cleanup: () => void): () => void;
}

/** An extension attached through `createEditor({ extensions: [...] })`. */
export interface EditorExtension {
  /** Extension namespace id; must be valid for `Score.extensions` (e.g. `studio`, `com.example.studio`). */
  id: string;
  name?: string;
  /** Extension schema version; matches the version stored in `score.extensions[id]` when present. */
  version?: string | number;
  /** Called once when attached. Return a cleanup function or register cleanups via `api.onDispose()`. */
  activate(api: EditorExtensionApi): void | (() => void);
  /** Optional SVG overlay layer rendered after core notation in both staff and jianpu views. */
  render?(context: RenderExtensionContext): string;
  /**
   * Optional playback transformer: receives base sounding events and returns performed events
   * (e.g. ornaments, articulations, octave marks, fermata, tremolo).
   */
  playback?(events: PlaybackEvent[], context: PlaybackContext): PlaybackEvent[];
}

export interface ExtensionErrorDetail {
  extensionId: string;
  phase: 'activate' | 'toolbar' | 'panel' | 'update' | 'dispose' | 'render' | 'playback';
  error: unknown;
}
