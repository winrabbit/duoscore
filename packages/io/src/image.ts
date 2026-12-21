import type { Score, ViewMode } from '@duoscore/core';
import {
  DARK_TOKENS,
  LIGHT_TOKENS,
  renderWithLayout,
  type RenderExtension,
  type WatermarkSetting,
} from '@duoscore/render';

export interface SVGExportOptions {
  /** Notation view to render. Defaults to `'staff'`. */
  view?: ViewMode;
  /** Colour theme baked into the SVG. Defaults to `'light'` (print-friendly). */
  theme?: 'light' | 'dark';
  /** Layout width in pixels. Defaults to 1000. */
  width?: number;
  showTitle?: boolean;
  showLyrics?: boolean;
  padding?: number;
  /** Optional watermark text or configuration (`{ text, enabled, opacity, fontSize, angle, color }`). */
  watermark?: WatermarkSetting;
  /** Optional extension SVG overlay renderers included in the exported image. */
  extensions?: RenderExtension[];
}

export interface PNGExportOptions extends SVGExportOptions {
  /** Rasterization scale factor (0.5–4). Defaults to 2. */
  scale?: number;
}

interface PreparedSvg {
  svg: string;
  width: number;
  height: number;
  background: [number, number, number];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function parseHexColor(color: string): [number, number, number] {
  const hex = color.trim();
  if (/^#[0-9a-f]{6}$/i.test(hex)) {
    return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  }
  if (/^#[0-9a-f]{3}$/i.test(hex)) {
    return [parseInt(hex[1] + hex[1], 16), parseInt(hex[2] + hex[2], 16), parseInt(hex[3] + hex[3], 16)];
  }
  return [255, 255, 255];
}

function prepareSvg(score: Score, options: SVGExportOptions): PreparedSvg {
  const layout = renderWithLayout(score, {
    view: options.view ?? 'staff',
    width: options.width ?? 1000,
    showTitle: options.showTitle,
    showLyrics: options.showLyrics,
    padding: options.padding,
    watermark: options.watermark,
    extensions: options.extensions,
  });
  const tokens = options.theme === 'dark' ? DARK_TOKENS : LIGHT_TOKENS;
  const inlineVars = Object.entries(tokens)
    .map(([key, value]) => `${key}:${value}`)
    .join(';');
  const svg = layout.result.svg.replace('<svg ', `<svg style="${inlineVars}" `);
  return {
    svg,
    width: layout.result.width,
    height: layout.result.height,
    background: parseHexColor(tokens['--duoscore-bg'] ?? '#ffffff'),
  };
}

/**
 * Render a score to a standalone SVG string with the chosen theme baked in.
 * Works headlessly (Node, SSR, browser).
 */
export function exportSVG(score: Score, options: SVGExportOptions = {}): string {
  return prepareSvg(score, options).svg;
}

export function exportSVGBlob(score: Score, options: SVGExportOptions = {}): Blob {
  return new Blob([exportSVG(score, options)], { type: 'image/svg+xml;charset=utf-8' });
}

/**
 * Rasterize a score to PNG bytes using the browser Canvas API.
 * Respects the selected notation view and bakes in the chosen colour theme.
 */
export async function exportPNG(score: Score, options: PNGExportOptions = {}): Promise<Uint8Array> {
  if (
    typeof document === 'undefined' ||
    typeof Image === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    throw new Error('PNG export requires a browser environment with Canvas support');
  }

  const prepared = prepareSvg(score, options);
  const requestedScale = clamp(options.scale ?? 2, 0.5, 4);
  const maxSide = 16000;
  const scale = Math.max(0.5, Math.min(requestedScale, maxSide / Math.max(1, prepared.width, prepared.height)));
  const canvasWidth = Math.max(1, Math.round(prepared.width * scale));
  const canvasHeight = Math.max(1, Math.round(prepared.height * scale));

  const blob = new Blob([prepared.svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Failed to rasterize score SVG for PNG export'));
      image.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context is not available for PNG export');
    const [r, g, b] = prepared.background;
    context.fillStyle = `rgb(${r}, ${g}, ${b})`;
    context.fillRect(0, 0, canvasWidth, canvasHeight);
    context.drawImage(image, 0, 0, canvasWidth, canvasHeight);
    const pngBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/png');
    });
    if (!pngBlob) throw new Error('Failed to encode score image as PNG');
    return new Uint8Array(await pngBlob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function exportPNGBlob(score: Score, options: PNGExportOptions = {}): Promise<Blob> {
  const bytes = await exportPNG(score, options);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: 'image/png' });
}
