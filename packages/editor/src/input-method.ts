import type { ViewMode } from '@duoscore/core';

export type InputMethod = 'jianpu' | 'staff';
export type InputMethodSetting = 'auto' | InputMethod;

export const INPUT_METHOD_STORAGE_KEY = 'duoscore.inputMethod';

export function normalizeInputMethodSetting(setting: string | null | undefined): InputMethodSetting {
  if (setting === 'jianpu' || setting === 'staff') return setting;
  return 'auto';
}

export function getStoredInputMethodSetting(): InputMethodSetting | null {
  try {
    const value = typeof localStorage !== 'undefined' ? localStorage.getItem(INPUT_METHOD_STORAGE_KEY) : null;
    if (value === 'auto' || value === 'jianpu' || value === 'staff') return value;
    return null;
  } catch {
    return null;
  }
}

export function setStoredInputMethodSetting(setting: InputMethodSetting): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(INPUT_METHOD_STORAGE_KEY, normalizeInputMethodSetting(setting));
    }
  } catch {
    /* storage may be unavailable */
  }
}

/** Resolution: explicit `'jianpu' | 'staff'` → stored setting → the current view's default input method. */
export function resolveInputMethod(
  setting: InputMethodSetting | string | null | undefined,
  view: ViewMode,
): InputMethod {
  const normalized = normalizeInputMethodSetting(setting);
  if (normalized !== 'auto') return normalized;
  const stored = getStoredInputMethodSetting();
  if (stored && stored !== 'auto') return stored;
  return view === 'jianpu' ? 'jianpu' : 'staff';
}
