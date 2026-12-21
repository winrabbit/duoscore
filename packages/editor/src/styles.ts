import { themeFallbackCss } from '@duoscore/render';

const FONT_STACK =
  "'Noto Sans SC', 'PingFang SC', 'Hiragino Sans GB', 'Segoe UI', system-ui, -apple-system, sans-serif";

export const EDITOR_CSS = `
${themeFallbackCss('.ds-root')}

.ds-root {
  --_ui-bg: var(--duoscore-bg, var(--ds-theme-bg, #fffdf8));
  --_ui-fg: var(--duoscore-fg, var(--ds-theme-fg, #211c16));
  --_ui-fg-soft: var(--duoscore-fg-soft, var(--ds-theme-fg-soft, #4a4138));
  --_ui-muted: var(--duoscore-muted, var(--ds-theme-muted, #7a6f61));
  --_ui-subtle: var(--duoscore-subtle, var(--ds-theme-subtle, #c9bdaa));
  --_ui-surface: var(--duoscore-surface, var(--ds-theme-surface, #f5f0e6));
  --_ui-surface-2: var(--duoscore-surface-2, var(--ds-theme-surface-2, #ece4d6));
  --_ui-border: var(--duoscore-border, var(--ds-theme-border, #dcd2c1));
  --_ui-accent: var(--duoscore-accent, var(--ds-theme-accent, #c2410c));
  --_ui-accent-hover: var(--duoscore-accent-hover, var(--ds-theme-accent-hover, #9a3412));
  --_ui-accent-soft: var(--duoscore-accent-soft, var(--ds-theme-accent-soft, #fbe2d5));
  --_ui-accent-contrast: var(--duoscore-accent-contrast, var(--ds-theme-accent-contrast, #fffaf5));
  --_ui-danger: var(--duoscore-danger, var(--ds-theme-danger, #b91c1c));
  --_ui-focus: var(--duoscore-focus, var(--ds-theme-focus, #0284c7));
  --_ui-shadow: var(--duoscore-shadow, var(--ds-theme-shadow, rgba(60, 42, 20, 0.12)));

  display: flex;
  flex-direction: column;
  min-width: 0;
  width: 100%;
  overflow: hidden;
  border: 1px solid var(--_ui-border);
  border-radius: 18px;
  background: var(--_ui-bg);
  color: var(--_ui-fg);
  font-family: ${FONT_STACK};
  font-size: 14px;
  line-height: 1.4;
  -webkit-font-smoothing: antialiased;
  box-shadow: 0 1px 2px var(--_ui-shadow), 0 24px 60px -42px var(--_ui-shadow);
}

.ds-root *,
.ds-root *::before,
.ds-root *::after {
  box-sizing: border-box;
}

.ds-root button,
.ds-root input,
.ds-root select {
  font-family: inherit;
}

.ds-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  padding: 10px 12px;
  background: var(--_ui-surface);
  border-bottom: 1px solid var(--_ui-border);
}

.ds-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.ds-extension-panels {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--_ui-border);
  background: var(--_ui-surface);
}

.ds-extension-panels:empty {
  display: none;
}

.ds-extension-panel {
  min-width: 0;
}

.ds-meta-group {
  flex: 1 1 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  min-width: 0;
}

.ds-meta-field {
  flex: 1 1 200px;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.ds-meta-field:first-child {
  flex: 1.4 1 240px;
}

.ds-meta-field .ds-input {
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
}

.ds-sep {
  width: 1px;
  align-self: stretch;
  margin: 3px 1px;
  background: var(--_ui-border);
}

.ds-spacer {
  flex: 1 1 auto;
}

.ds-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 30px;
  padding: 0 9px;
  border: 1px solid var(--_ui-border);
  border-radius: 8px;
  background: var(--_ui-bg);
  color: var(--_ui-fg-soft);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background 140ms ease, border-color 140ms ease, color 140ms ease, transform 80ms ease;
}

.ds-btn:hover:not(:disabled) {
  background: var(--_ui-accent-soft);
  border-color: var(--_ui-accent);
  color: var(--_ui-fg);
}

.ds-btn:active:not(:disabled) {
  transform: translateY(0.5px);
}

.ds-btn:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

.ds-btn:focus-visible,
.ds-select:focus-visible,
.ds-input:focus-visible,
.ds-seg-btn:focus-visible {
  outline: 2px solid var(--_ui-focus);
  outline-offset: 1px;
}

.ds-btn-primary {
  background: var(--_ui-accent);
  border-color: var(--_ui-accent);
  color: var(--_ui-accent-contrast);
}

.ds-btn-primary:hover:not(:disabled) {
  background: var(--_ui-accent-hover);
  border-color: var(--_ui-accent-hover);
  color: var(--_ui-accent-contrast);
}

.ds-btn[aria-pressed="true"] {
  background: var(--_ui-accent-soft);
  border-color: var(--_ui-accent);
  color: var(--_ui-accent);
}

.ds-btn-icon {
  width: 30px;
  padding: 0;
}

.ds-btn svg {
  flex: none;
}

.ds-select,
.ds-input {
  height: 30px;
  min-width: 0;
  padding: 0 8px;
  border: 1px solid var(--_ui-border);
  border-radius: 8px;
  background: var(--_ui-bg);
  color: var(--_ui-fg);
  font-size: 12.5px;
  font-weight: 500;
}

.ds-select {
  cursor: pointer;
}

.ds-export-select {
  min-width: 86px;
}

.ds-input::placeholder {
  color: var(--_ui-muted);
  opacity: 0.75;
}

.ds-input[data-action="tempo"] {
  width: 58px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.ds-field {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  color: var(--_ui-muted);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

.ds-field-label {
  letter-spacing: 0.02em;
}

.ds-lyric-field {
  flex: 0 1 190px;
}

.ds-lyric-field .ds-input {
  width: 100%;
  min-width: 110px;
  flex: 1 1 auto;
}

.ds-lyric-field .ds-input:disabled {
  opacity: 0.55;
}

.ds-segmented {
  display: inline-flex;
  padding: 2px;
  border: 1px solid var(--_ui-border);
  border-radius: 9px;
  background: var(--_ui-surface-2);
}

.ds-seg-btn {
  appearance: none;
  height: 24px;
  padding: 0 8px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--_ui-muted);
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;
}

.ds-seg-btn:hover {
  color: var(--_ui-fg);
}

.ds-seg-btn[aria-pressed="true"] {
  background: var(--_ui-bg);
  color: var(--_ui-fg);
  box-shadow: 0 1px 2px var(--_ui-shadow);
}

.ds-score-wrap {
  padding: 20px 12px 6px;
  background: var(--_ui-bg);
  overflow: auto;
}

.ds-zoom {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.ds-zoom-select {
  width: 72px;
  padding: 0 4px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.ds-score {
  min-height: 120px;
  border-radius: 10px;
  outline: none;
  cursor: text;
}

/* The score surface is the editing canvas; suppress the focus ring completely. */
.ds-score:focus,
.ds-score:focus-visible {
  outline: none;
  box-shadow: none;
}

.ds-score svg.ds-svg {
  display: block;
  width: 100%;
  height: auto;
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
}

.ds-root[data-readonly="true"] .ds-score {
  cursor: default;
}

.ds-score .ds-note-group:hover .ds-note-bg {
  opacity: 0.5;
}

.ds-score .ds-note-group.is-selected .ds-note-bg,
.ds-score .ds-note-group.is-selected:hover .ds-note-bg {
  opacity: 0;
}

.ds-score .ds-note-group.is-active:hover .ds-note-bg,
.ds-score .ds-note-group.is-playing:hover .ds-note-bg {
  opacity: 1;
}

.ds-hints {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 3px 12px;
  padding: 8px 14px 10px;
  border-top: 1px dashed var(--_ui-border);
  background: var(--_ui-surface);
  color: var(--_ui-muted);
  font-size: 11.5px;
  line-height: 1.5;
}

.ds-hints-main {
  min-width: 0;
}

.ds-hints-meta {
  color: var(--_ui-accent);
  font-weight: 650;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.ds-hints-meta[data-active="false"] {
  color: var(--_ui-muted);
  font-weight: 500;
}

.ds-live {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.ds-file-input {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
  opacity: 0;
  pointer-events: none;
}

.ds-grace-degree {
  min-width: 52px;
}

@media (max-width: 560px) {
  .ds-toolbar {
    padding: 8px;
    gap: 5px 6px;
  }
  .ds-sep {
    display: none;
  }
  .ds-btn {
    height: 32px;
  }
  .ds-btn-icon {
    width: 32px;
  }
  .ds-select,
  .ds-input {
    height: 32px;
  }
  .ds-field-label {
    display: none;
  }
  .ds-lyric-field {
    flex: 1 1 150px;
  }
  .ds-lyric-field .ds-field-label,
  .ds-meta-field .ds-field-label {
    display: inline;
  }
  .ds-meta-field,
  .ds-meta-field:first-child {
    flex: 1 1 100%;
  }
  .ds-score-wrap {
    padding: 14px 2px 0;
  }
  .ds-hints {
    padding: 7px 10px 9px;
    font-size: 11px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ds-btn,
  .ds-seg-btn,
  .ds-note-bg {
    transition: none;
  }
}
`;
