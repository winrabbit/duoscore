import type { Score, ViewMode } from '@duoscore/core';
import {
  DARK_TOKENS,
  LIGHT_TOKENS,
  renderWithLayout,
  type RenderExtension,
  type WatermarkSetting,
} from '@duoscore/render';

export const PDF_PAGE_SIZES = {
  a4: { width: 595.28, height: 841.89 },
  letter: { width: 612, height: 792 },
} as const;

export interface PdfImagePage {
  jpeg: Uint8Array;
  pixelWidth: number;
  pixelHeight: number;
}

export interface PdfDocumentOptions {
  pageWidth: number;
  pageHeight: number;
  /** Margin in PDF points. Defaults to 36. */
  margin?: number;
  background?: [number, number, number];
}

export interface PDFExportOptions {
  /** Notation view to render. Defaults to `'staff'`. */
  view?: ViewMode;
  /** Colour theme baked into the SVG before rasterizing. Defaults to `'light'` (print-friendly). */
  theme?: 'light' | 'dark';
  /** SVG layout width in pixels. Defaults to 1000. */
  width?: number;
  /** Rasterization scale factor (1–4). Defaults to 2. */
  scale?: number;
  pageSize?: 'a4' | 'letter';
  orientation?: 'portrait' | 'landscape';
  /** Page margin in PDF points. Defaults to 36. */
  margin?: number;
  /** JPEG quality between 0.5 and 1. Defaults to 0.95. */
  quality?: number;
  /** Optional watermark text or configuration baked into the rendered pages. */
  watermark?: WatermarkSetting;
  /** Optional extension SVG overlay renderers included in the rendered pages. */
  extensions?: RenderExtension[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function formatNumber(value: number): string {
  return String(Math.round(value * 100) / 100);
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

class ByteWriter {
  private readonly chunks: Uint8Array[] = [];
  private total = 0;

  get length(): number {
    return this.total;
  }

  writeAscii(text: string): void {
    this.writeBytes(new TextEncoder().encode(text));
  }

  writeBytes(bytes: Uint8Array): void {
    this.chunks.push(bytes);
    this.total += bytes.byteLength;
  }

  toUint8Array(): Uint8Array {
    const out = new Uint8Array(this.total);
    let offset = 0;
    for (const chunk of this.chunks) {
      out.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return out;
  }
}

/**
 * Assemble a PDF document from already-encoded JPEG pages.
 * Pure byte-level builder with no DOM dependency (useful for tests and custom pipelines).
 */
export function buildImagePdf(pages: PdfImagePage[], options: PdfDocumentOptions): Uint8Array {
  if (pages.length === 0) throw new Error('PDF export requires at least one page');
  const pageWidth = options.pageWidth;
  const pageHeight = options.pageHeight;
  const margin = options.margin ?? 36;
  const background = options.background ?? [255, 255, 255];
  const contentWidth = Math.max(1, pageWidth - margin * 2);
  const contentHeight = Math.max(1, pageHeight - margin * 2);

  const writer = new ByteWriter();
  writer.writeBytes(Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a])); // %PDF-1.4\n
  writer.writeBytes(Uint8Array.from([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])); // binary comment

  const pageCount = pages.length;
  const totalObjects = 2 + pageCount * 3;
  const offsets = new Array<number>(totalObjects + 1).fill(0);

  offsets[1] = writer.length;
  writer.writeAscii('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets[2] = writer.length;
  const kids = pages.map((_, index) => `${3 + index * 3} 0 R`).join(' ');
  writer.writeAscii(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${pageCount} >>\nendobj\n`);

  pages.forEach((page, index) => {
    const pageObject = 3 + index * 3;
    const contentObject = pageObject + 1;
    const imageObject = pageObject + 2;

    offsets[pageObject] = writer.length;
    writer.writeAscii(
      `${pageObject} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${formatNumber(pageWidth)} ${formatNumber(
        pageHeight,
      )}] /Resources << /XObject << /Im0 ${imageObject} 0 R >> >> /Contents ${contentObject} 0 R >>\nendobj\n`,
    );

    const imageHeight = Math.min(contentHeight, (page.pixelHeight / Math.max(1, page.pixelWidth)) * contentWidth);
    const x = margin;
    const y = pageHeight - margin - imageHeight;
    const r = formatNumber(background[0] / 255);
    const g = formatNumber(background[1] / 255);
    const b = formatNumber(background[2] / 255);
    const content = [
      'q',
      `${r} ${g} ${b} rg`,
      `0 0 ${formatNumber(pageWidth)} ${formatNumber(pageHeight)} re f`,
      'Q',
      'q',
      `${formatNumber(contentWidth)} 0 0 ${formatNumber(imageHeight)} ${formatNumber(x)} ${formatNumber(y)} cm`,
      '/Im0 Do',
      'Q',
      '',
    ].join('\n');
    const contentBytes = new TextEncoder().encode(content);

    offsets[contentObject] = writer.length;
    writer.writeAscii(`${contentObject} 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
    writer.writeBytes(contentBytes);
    writer.writeAscii('endstream\nendobj\n');

    offsets[imageObject] = writer.length;
    writer.writeAscii(
      `${imageObject} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.pixelWidth} /Height ${page.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.byteLength} >>\nstream\n`,
    );
    writer.writeBytes(page.jpeg);
    writer.writeAscii('\nendstream\nendobj\n');
  });

  const xrefOffset = writer.length;
  writer.writeAscii(`xref\n0 ${totalObjects + 1}\n`);
  writer.writeAscii('0000000000 65535 f \n');
  for (let objectIndex = 1; objectIndex <= totalObjects; objectIndex++) {
    writer.writeAscii(`${String(offsets[objectIndex]).padStart(10, '0')} 00000 n \n`);
  }
  writer.writeAscii(`trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);
  return writer.toUint8Array();
}

async function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', quality);
  });
  if (!blob) throw new Error('Failed to encode PDF page image');
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Export a score to a paginated PDF using browser Canvas rasterization.
 * Respects the selected notation view and produces crisp print-resolution pages.
 */
export async function exportPDF(score: Score, options: PDFExportOptions = {}): Promise<Uint8Array> {
  if (
    typeof document === 'undefined' ||
    typeof Image === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    throw new Error('PDF export requires a browser environment with Canvas support');
  }

  const view = options.view ?? 'staff';
  const layout = renderWithLayout(score, {
    view,
    width: options.width ?? 1000,
    showTitle: true,
    showLyrics: true,
    watermark: options.watermark,
    extensions: options.extensions,
  });
  const tokens = options.theme === 'dark' ? DARK_TOKENS : LIGHT_TOKENS;
  const inlineVars = Object.entries(tokens)
    .map(([key, value]) => `${key}:${value}`)
    .join(';');
  const themedSvg = layout.result.svg.replace('<svg ', `<svg style="${inlineVars}" `);
  const background = parseHexColor(tokens['--duoscore-bg'] ?? '#ffffff');

  const requestedScale = clamp(options.scale ?? 2, 0.5, 4);
  const maxSide = 16000;
  const scale = Math.max(0.5, Math.min(requestedScale, maxSide / Math.max(1, layout.result.height)));
  const canvasWidth = Math.max(1, Math.round(layout.result.width * scale));
  const canvasHeight = Math.max(1, Math.round(layout.result.height * scale));

  const svgBlob = new Blob([themedSvg], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Failed to rasterize score SVG for PDF export'));
      image.src = svgUrl;
    });

    const sourceCanvas = document.createElement('canvas');
    sourceCanvas.width = canvasWidth;
    sourceCanvas.height = canvasHeight;
    const sourceContext = sourceCanvas.getContext('2d');
    if (!sourceContext) throw new Error('Canvas 2D context is not available for PDF export');
    sourceContext.fillStyle = `rgb(${background[0]}, ${background[1]}, ${background[2]})`;
    sourceContext.fillRect(0, 0, canvasWidth, canvasHeight);
    sourceContext.drawImage(image, 0, 0, canvasWidth, canvasHeight);

    const size = PDF_PAGE_SIZES[options.pageSize ?? 'a4'];
    const landscape = options.orientation === 'landscape';
    const pageWidth = landscape ? size.height : size.width;
    const pageHeight = landscape ? size.width : size.height;
    const margin = options.margin ?? 36;
    const contentWidth = Math.max(1, pageWidth - margin * 2);
    const contentHeight = Math.max(1, pageHeight - margin * 2);
    const sliceHeightPx = Math.max(1, Math.floor((contentHeight / contentWidth) * canvasWidth));
    const quality = clamp(options.quality ?? 0.95, 0.5, 1);

    const pages: PdfImagePage[] = [];
    for (let offset = 0; offset < canvasHeight; offset += sliceHeightPx) {
      const sliceHeight = Math.min(sliceHeightPx, canvasHeight - offset);
      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = canvasWidth;
      sliceCanvas.height = sliceHeight;
      const sliceContext = sliceCanvas.getContext('2d');
      if (!sliceContext) throw new Error('Canvas 2D context is not available for PDF export');
      sliceContext.drawImage(sourceCanvas, 0, offset, canvasWidth, sliceHeight, 0, 0, canvasWidth, sliceHeight);
      pages.push({
        jpeg: await canvasToJpeg(sliceCanvas, quality),
        pixelWidth: canvasWidth,
        pixelHeight: sliceHeight,
      });
    }

    return buildImagePdf(pages, { pageWidth, pageHeight, margin, background });
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

export async function exportPDFBlob(score: Score, options: PDFExportOptions = {}): Promise<Blob> {
  const bytes = await exportPDF(score, options);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: 'application/pdf' });
}
