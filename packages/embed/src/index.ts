export { DuoScoreElement, defineDuoscoreElement } from './element';
export { attachIframeBridge, type IframeBridgeOptions } from './iframe';
export {
  createEditor,
  createTranslator,
  resolveLanguage,
  resolveTheme,
  detectBrowserLanguage,
  getStoredLanguage,
  setStoredLanguage,
  getStoredTheme,
  setStoredTheme,
} from '@duoscore/editor';
export type {
  EditorConfig,
  EditorEvents,
  LanguageSetting,
  ResolvedTheme,
  ScoreExportFormat,
  ThemeSetting,
} from '@duoscore/editor';
export { render, renderScore } from '@duoscore/render';
export type { Score, Note, Track, ViewMode, Selection, LoopRange } from '@duoscore/core';

import { defineDuoscoreElement } from './element';

// Auto-register when loaded via <script> or imported in a browser.
if (typeof customElements !== 'undefined') {
  defineDuoscoreElement();
}
