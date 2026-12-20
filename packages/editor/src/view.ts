import type { ViewMode } from '@duoscore/core';

export type ViewSetting = 'auto' | ViewMode;

export const VIEW_STORAGE_KEY = 'duoscore.view';

/** Default view when no preference has been stored yet. */
export const DEFAULT_VIEW: ViewMode = 'staff';

export function normalizeViewMode(view: string | null | undefined): ViewMode {
  return view === 'jianpu' ? 'jianpu' : 'staff';
}

export function normalizeViewSetting(setting: string | null | undefined): ViewSetting {
  if (setting === 'jianpu' || setting === 'staff') return setting;
  return 'auto';
}

export function getStoredView(): ViewMode | null {
  try {
    const value = typeof localStorage !== 'undefined' ? localStorage.getItem(VIEW_STORAGE_KEY) : null;
    return value === 'jianpu' || value === 'staff' ? value : null;
  } catch {
    return null;
  }
}

export function setStoredView(view: ViewMode): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(VIEW_STORAGE_KEY, normalizeViewMode(view));
  } catch {
    /* storage may be unavailable */
  }
}

/**
 * Resolution order: explicit `'jianpu' | 'staff'` → manual choice (localStorage)
 * → default `'staff'` (staff notation).
 */
export function resolveView(setting: ViewSetting | string | null | undefined = 'auto'): ViewMode {
  const normalized = normalizeViewSetting(setting);
  if (normalized !== 'auto') return normalized;
  return getStoredView() ?? DEFAULT_VIEW;
}
