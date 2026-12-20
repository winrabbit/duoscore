export interface ThemeTokens {
  [key: string]: string;
}

/** Shared design tokens. Hosts can override any token via CSS custom properties. */
export const LIGHT_TOKENS: ThemeTokens = {
  '--duoscore-bg': '#fffdf8',
  '--duoscore-fg': '#211c16',
  '--duoscore-fg-soft': '#4a4138',
  '--duoscore-muted': '#7a6f61',
  '--duoscore-subtle': '#c9bdaa',
  '--duoscore-surface': '#f5f0e6',
  '--duoscore-surface-2': '#ece4d6',
  '--duoscore-border': '#dcd2c1',
  '--duoscore-accent': '#c2410c',
  '--duoscore-accent-hover': '#9a3412',
  '--duoscore-accent-soft': '#fbe2d5',
  '--duoscore-accent-contrast': '#fffaf5',
  '--duoscore-selection': '#f6d3c2',
  '--duoscore-playhead': '#d97706',
  '--duoscore-playhead-soft': '#fde7b8',
  '--duoscore-danger': '#b91c1c',
  '--duoscore-focus': '#0284c7',
  '--duoscore-shadow': 'rgba(60, 42, 20, 0.12)',
};

export const DARK_TOKENS: ThemeTokens = {
  '--duoscore-bg': '#171411',
  '--duoscore-fg': '#f4efe6',
  '--duoscore-fg-soft': '#ddd4c7',
  '--duoscore-muted': '#a79c8d',
  '--duoscore-subtle': '#5d5348',
  '--duoscore-surface': '#221d18',
  '--duoscore-surface-2': '#2d261f',
  '--duoscore-border': '#3d342b',
  '--duoscore-accent': '#ff7a45',
  '--duoscore-accent-hover': '#ff9568',
  '--duoscore-accent-soft': '#3d2116',
  '--duoscore-accent-contrast': '#1b110c',
  '--duoscore-selection': '#4a2a1b',
  '--duoscore-playhead': '#fbbf24',
  '--duoscore-playhead-soft': '#453414',
  '--duoscore-danger': '#f87171',
  '--duoscore-focus': '#38bdf8',
  '--duoscore-shadow': 'rgba(0, 0, 0, 0.45)',
};

function tokenBlock(selector: string, tokens: ThemeTokens): string {
  const entries = Object.entries(tokens)
    .map(([key, value]) => `  ${key}: ${value};`)
    .join('\n');
  return `${selector} {\n${entries}\n}`;
}

/** CSS variable definitions for a host page that opts into duoscore theme tokens. */
export const DUOSCORE_THEME_CSS = `${tokenBlock('html[data-duoscore-theme="light"]', LIGHT_TOKENS)}
${tokenBlock('html[data-duoscore-theme="dark"]', DARK_TOKENS)}`;

/** Internal fallback variables consumed by the editor and renderer; host tokens win. */
export function themeFallbackCss(selectorPrefix = '.ds-root'): string {
  const toInternal = (tokens: ThemeTokens): ThemeTokens => {
    const out: ThemeTokens = {};
    for (const [key, value] of Object.entries(tokens)) {
      out[key.replace('--duoscore-', '--ds-theme-')] = value;
    }
    return out;
  };
  return `${tokenBlock(`${selectorPrefix}[data-duoscore-theme="light"]`, toInternal(LIGHT_TOKENS))}
${tokenBlock(`${selectorPrefix}[data-duoscore-theme="dark"]`, toInternal(DARK_TOKENS))}`;
}

export function tokensToCss(selector: string, tokens: ThemeTokens): string {
  return tokenBlock(selector, tokens);
}
