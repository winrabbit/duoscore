export const ZOOM_STORAGE_KEY = 'duoscore.zoom';
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 2;
export const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

export function clampZoom(value: number): number {
  if (!Number.isFinite(value)) return 1;
  const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
  return Math.round(clamped * 100) / 100;
}

export function zoomToPercent(zoom: number): number {
  return Math.round(clampZoom(zoom) * 100);
}

export function getStoredZoom(): number | null {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(ZOOM_STORAGE_KEY) : null;
    if (raw === null) return null;
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? clampZoom(value) : null;
  } catch {
    return null;
  }
}

export function setStoredZoom(zoom: number): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(ZOOM_STORAGE_KEY, String(clampZoom(zoom)));
  } catch {
    /* storage may be unavailable */
  }
}

/** Return the next preset zoom step in the given direction, or the current value at a bound. */
export function stepZoom(zoom: number, direction: 1 | -1): number {
  const current = clampZoom(zoom);
  if (direction > 0) {
    const next = ZOOM_STEPS.find((step) => step > current + 1e-9);
    return next ?? MAX_ZOOM;
  }
  const previous = [...ZOOM_STEPS].reverse().find((step) => step < current - 1e-9);
  return previous ?? MIN_ZOOM;
}
