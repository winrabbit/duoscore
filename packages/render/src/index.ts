import type { Score, ViewMode } from '@duoscore/core';
import { layoutJianpu, renderJianpu } from './jianpu';
import { layoutStaff, renderStaff } from './staff';
import type { RenderLayout, RenderOptions, RenderedScore } from './types';

export type {
  MeasureBox,
  NoteBox,
  RenderExtension,
  RenderExtensionContext,
  RenderLayout,
  RenderOptions,
  RenderedScore,
  ResolvedWatermark,
  WatermarkOptions,
  WatermarkSetting,
} from './types';
export { layoutJianpu, renderJianpu } from './jianpu';
export { layoutStaff, renderStaff } from './staff';
export {
  DARK_TOKENS,
  DUOSCORE_THEME_CSS,
  LIGHT_TOKENS,
  themeFallbackCss,
  tokensToCss,
  type ThemeTokens,
} from './theme';
export {
  DEFAULT_PADDING,
  DEFAULT_WIDTH,
  escapeXml,
  estimateTextWidth,
  renderExtensionLayers,
  renderHeader,
  renderStyle,
  renderWatermark,
  resolveWatermark,
  svgOpenTag,
} from './svg';

export function renderScore(score: Score, options: RenderOptions = {}): string {
  return renderWithLayout(score, options).result.svg;
}

export function renderWithLayout(score: Score, options: RenderOptions = {}): RenderLayout {
  const view = options.view ?? 'jianpu';
  return view === 'staff' ? layoutStaff(score, options) : layoutJianpu(score, options);
}

/** Primary rendering entry point: `render(score, 'jianpu') -> SVG string`. */
export function render(
  score: Score,
  viewOrOptions: ViewMode | RenderOptions = 'jianpu',
  options: RenderOptions = {},
): string {
  if (typeof viewOrOptions === 'string') {
    return renderScore(score, { ...options, view: viewOrOptions });
  }
  return renderScore(score, viewOrOptions);
}

export function renderToResult(score: Score, options: RenderOptions = {}): RenderedScore {
  return renderWithLayout(score, options).result;
}

export { layoutJianpu as layoutJianpuScore, layoutStaff as layoutStaffScore };
export { renderJianpu as renderJianpuScore, renderStaff as renderStaffScore };
