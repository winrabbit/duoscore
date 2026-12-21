import type { Score } from '@duoscore/core';
import { degreeLabel, keyName } from '@duoscore/core';
import type {
  RenderExtension,
  RenderExtensionContext,
  RenderOptions,
  ResolvedWatermark,
  WatermarkSetting,
} from './types';

export const DEFAULT_WIDTH = 900;
export const DEFAULT_PADDING = 28;
export const FONT_STACK =
  "'Noto Sans SC', 'PingFang SC', 'Hiragino Sans GB', 'Segoe UI', system-ui, -apple-system, sans-serif";
export const MUSIC_FONT_STACK = "'Bravura', 'Noto Music', 'Apple Symbols', 'Segoe UI Symbol', serif";

export function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Approximate rendered text width in pixels, good enough for layout. */
export function estimateTextWidth(text: string, fontSize: number): number {
  let width = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (
      (code >= 0x2e80 && code <= 0x9fff) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xff00 && code <= 0xffef) ||
      (code >= 0x3000 && code <= 0x303f)
    ) {
      width += fontSize;
    } else if (ch === ' ') {
      width += fontSize * 0.32;
    } else if (/[ilI.,'!|:;]/.test(ch)) {
      width += fontSize * 0.32;
    } else if (/[mwMW]/.test(ch)) {
      width += fontSize * 0.88;
    } else {
      width += fontSize * 0.6;
    }
  }
  return width;
}

/** Render extension overlay layers after core score content, isolating failures per extension. */
export function renderExtensionLayers(
  extensions: RenderExtension[] | undefined,
  context: Omit<RenderExtensionContext, 'extension'>,
): string {
  if (!extensions || extensions.length === 0) return '';
  const layers: string[] = [];
  for (const extension of extensions) {
    try {
      const markup = extension.render({
        ...context,
        extension: context.score.extensions?.[extension.id],
      });
      if (typeof markup === 'string' && markup.trim()) {
        layers.push(`<g class="ds-extension-layer" data-extension="${escapeXml(extension.id)}">${markup}</g>`);
      }
    } catch {
      /* an extension failure must not prevent core notation from rendering */
    }
  }
  return layers.join('\n');
}

export interface HeaderResult {
  svg: string;
  height: number;
  width: number;
}

/** Shared title + meta (key, time signature, tempo) block. */
export function renderHeader(
  score: Score,
  width: number,
  padding: number,
  options: RenderOptions,
  _kind: 'jianpu' | 'staff' = 'jianpu',
): HeaderResult {
  void _kind;
  const showTitle = options.showTitle !== false;
  const hideHeader = options.hideHeader === true;
  const hasTitle = showTitle && !!score.title;
  const parts: string[] = [];
  let y = 0;

  if (hasTitle) {
    // Extra top breathing room below the editor toolbar; the title uses 28px bold.
    y = 44;
    parts.push(
      `<text class="ds-title" x="${width / 2}" y="${y}" text-anchor="middle" font-size="28" font-weight="700" fill="var(--_ds-fg)">${escapeXml(
        score.title!,
      )}</text>`,
    );
    y += 26;
  } else {
    y = 16;
  }

  if (!hideHeader) {
    // Printed-style header shared by jianpu and staff views: large key letter
    // (`1=C`), stacked fraction time signature, composer at top-right, tempo subtle.
    const top = y + (hasTitle ? 4 : 0);
    const keyLetter = keyName(score.key);
    const keyText = degreeLabel(score.key);
    const smallWidth = estimateTextWidth('1=', 18);
    const letterWidth = estimateTextWidth(keyLetter, 44);
    const keyWidth = smallWidth + 2 + letterWidth;
    const keyY = top + 38;
    parts.push(
      `<text class="ds-key" x="${padding}" y="${keyY.toFixed(1)}" aria-label="${escapeXml(
        keyText,
      )}" fill="var(--_ds-fg)"><tspan font-size="18" font-weight="650">1=</tspan><tspan font-size="44" font-weight="800" dx="2">${escapeXml(
        keyLetter,
      )}</tspan></text>`,
    );

    const ts = `${score.timeSignature[0]}/${score.timeSignature[1]}`;
    const tsX = padding + keyWidth + 16;
    parts.push(
      `<g class="ds-time-sig" aria-label="${escapeXml(ts)}" transform="translate(${tsX.toFixed(1)}, ${top.toFixed(1)})">
        <text class="ds-time-top" x="15" y="20" text-anchor="middle" font-size="20" font-weight="700" fill="var(--_ds-fg)">${
          score.timeSignature[0]
        }</text>
        <line class="ds-time-line" x1="2" y1="26" x2="28" y2="26" stroke="var(--_ds-fg)" stroke-width="1.8" stroke-linecap="round"/>
        <text class="ds-time-bottom" x="15" y="46" text-anchor="middle" font-size="20" font-weight="700" fill="var(--_ds-fg)">${
          score.timeSignature[1]
        }</text>
      </g>`,
    );

    const tempoText = `♩ = ${score.tempo}`;
    const tempoX = tsX + 42;
    const tempoY = top + 36;
    parts.push(
      `<text class="ds-tempo" x="${tempoX.toFixed(1)}" y="${tempoY.toFixed(1)}" font-size="13" fill="var(--_ds-muted)">${escapeXml(
        tempoText,
      )}</text>`,
    );

    let composerOnSecondLine = false;
    if (score.composer) {
      const tempoEnd = tempoX + estimateTextWidth(tempoText, 13);
      const composerWidth = estimateTextWidth(score.composer, 14);
      composerOnSecondLine = width - padding - composerWidth < tempoEnd + 18;
      if (composerOnSecondLine) {
        parts.push(
          `<text class="ds-composer" x="${padding}" y="${(top + 72).toFixed(
            1,
          )}" font-size="14" fill="var(--_ds-fg-soft)">${escapeXml(score.composer)}</text>`,
        );
      } else {
        parts.push(
          `<text class="ds-composer" x="${(width - padding).toFixed(
            1,
          )}" y="${(top + 22).toFixed(1)}" text-anchor="end" font-size="14" fill="var(--_ds-fg-soft)">${escapeXml(
            score.composer,
          )}</text>`,
        );
      }
    }
    const headerHeight = top + 54 + (composerOnSecondLine ? 24 : 0);
    return { svg: parts.join('\n'), height: headerHeight, width };
  }

  return { svg: parts.join('\n'), height: y, width };
}

export function svgOpenTag(width: number, height: number, className?: string, label?: string): string {
  const cls = ['ds-svg', className].filter(Boolean).join(' ');
  const aria = label ? ` role="img" aria-label="${escapeXml(label)}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" class="${cls}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMinYMin meet"${aria}>`;
}

const SVG_LIGHT_VARS =
  '--_ds-bg: var(--duoscore-bg, var(--ds-theme-bg, #fffdf8)); --_ds-fg: var(--duoscore-fg, var(--ds-theme-fg, #211c16)); --_ds-fg-soft: var(--duoscore-fg-soft, var(--ds-theme-fg-soft, #4a4138)); --_ds-muted: var(--duoscore-muted, var(--ds-theme-muted, #7a6f61)); --_ds-subtle: var(--duoscore-subtle, var(--ds-theme-subtle, #c9bdaa)); --_ds-surface: var(--duoscore-surface, var(--ds-theme-surface, #f5f0e6)); --_ds-border: var(--duoscore-border, var(--ds-theme-border, #dcd2c1)); --_ds-accent: var(--duoscore-accent, var(--ds-theme-accent, #c2410c)); --_ds-accent-soft: var(--duoscore-accent-soft, var(--ds-theme-accent-soft, #fbe2d5)); --_ds-selection: var(--duoscore-selection, var(--ds-theme-selection, #f6d3c2)); --_ds-playhead: var(--duoscore-playhead, var(--ds-theme-playhead, #d97706)); --_ds-playhead-soft: var(--duoscore-playhead-soft, var(--ds-theme-playhead-soft, #fde7b8));';
const SVG_DARK_VARS =
  '--_ds-bg: var(--duoscore-bg, var(--ds-theme-bg, #171411)); --_ds-fg: var(--duoscore-fg, var(--ds-theme-fg, #f4efe6)); --_ds-fg-soft: var(--duoscore-fg-soft, var(--ds-theme-fg-soft, #ddd4c7)); --_ds-muted: var(--duoscore-muted, var(--ds-theme-muted, #a79c8d)); --_ds-subtle: var(--duoscore-subtle, var(--ds-theme-subtle, #5d5348)); --_ds-surface: var(--duoscore-surface, var(--ds-theme-surface, #221d18)); --_ds-border: var(--duoscore-border, var(--ds-theme-border, #3d342b)); --_ds-accent: var(--duoscore-accent, var(--ds-theme-accent, #ff7a45)); --_ds-accent-soft: var(--duoscore-accent-soft, var(--ds-theme-accent-soft, #3d2116)); --_ds-selection: var(--duoscore-selection, var(--ds-theme-selection, #4a2a1b)); --_ds-playhead: var(--duoscore-playhead, var(--ds-theme-playhead, #fbbf24)); --_ds-playhead-soft: var(--duoscore-playhead-soft, var(--ds-theme-playhead-soft, #453414));';

/** Embedded stylesheet so a standalone SVG looks correct without host CSS. */
export function renderStyle(extraCss = ''): string {
  return `<style>
.ds-svg { font-family: ${FONT_STACK}; ${SVG_LIGHT_VARS} }
@media (prefers-color-scheme: dark) {
  .ds-svg { ${SVG_DARK_VARS} }
}
.ds-note-group { cursor: pointer; }
.ds-note-bg { opacity: 0; fill: var(--_ds-selection); transition: opacity 120ms ease; }
.ds-selection-band { fill: var(--_ds-selection); opacity: 0.92; }
.ds-note-group.is-selected .ds-note-bg { opacity: 0; }
.ds-note-group.is-active .ds-note-bg { opacity: 0.6; fill: var(--_ds-selection); stroke: var(--_ds-accent); stroke-width: 1.4; }
.ds-note-group.is-playing .ds-note-bg { opacity: 1; fill: var(--_ds-playhead-soft); stroke: var(--_ds-playhead); stroke-width: 1.6; }
.ds-note-hit { fill: transparent; pointer-events: all; }
.ds-lyric { pointer-events: none; }
${extraCss}
</style>`;
}

export function formatKeyLabel(key: number): string {
  return `1=${keyName(key)}`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function hashWatermark(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

/** Resolve a watermark setting to concrete render parameters (or null when hidden/empty). */
export function resolveWatermark(setting: WatermarkSetting | undefined): ResolvedWatermark | null {
  if (!setting) return null;
  if (typeof setting === 'string') {
    const text = setting.trim();
    if (!text) return null;
    return { text, opacity: 0.12, fontSize: 32, angle: -28, color: 'var(--_ds-fg-soft)' };
  }
  if (setting.enabled === false) return null;
  const text = (setting.text ?? '').trim();
  if (!text) return null;
  return {
    text,
    opacity: clamp(setting.opacity ?? 0.12, 0, 1),
    fontSize: clamp(setting.fontSize ?? 32, 8, 400),
    angle: Number.isFinite(setting.angle) ? (setting.angle as number) : -28,
    color: setting.color?.trim() || 'var(--_ds-fg-soft)',
  };
}

/** Render a tiled diagonal watermark layer that sits above the background and behind the score. */
export function renderWatermark(setting: WatermarkSetting | undefined, width: number, height: number): string {
  const watermark = resolveWatermark(setting);
  if (!watermark) return '';
  const textWidth = estimateTextWidth(watermark.text, watermark.fontSize);
  const tileWidth = Math.max(260, textWidth + 140);
  const tileHeight = Math.max(150, watermark.fontSize * 4.5);
  const id = `ds-watermark-${hashWatermark(`${watermark.text}|${watermark.fontSize}|${watermark.angle}`)}`;
  const x = tileWidth / 2;
  const y = tileHeight / 2 + watermark.fontSize * 0.35;
  return `<defs><pattern id="${id}" width="${tileWidth.toFixed(1)}" height="${tileHeight.toFixed(
    1,
  )}" patternUnits="userSpaceOnUse" patternTransform="rotate(${watermark.angle})"><text class="ds-watermark-text" x="${x.toFixed(
    1,
  )}" y="${y.toFixed(1)}" text-anchor="middle" font-size="${watermark.fontSize}" font-weight="700" font-family="${FONT_STACK}" fill="${escapeXml(
    watermark.color,
  )}">${escapeXml(watermark.text)}</text></pattern></defs><rect class="ds-watermark" x="0" y="0" width="${width}" height="${height}" fill="url(#${id})" opacity="${watermark.opacity}" pointer-events="none" aria-hidden="true"/>`;
}
