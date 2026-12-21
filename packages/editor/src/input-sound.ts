export const INPUT_SOUND_STORAGE_KEY = 'duoscore.inputSound';

export function getStoredInputSound(): boolean | null {
  try {
    const value = typeof localStorage !== 'undefined' ? localStorage.getItem(INPUT_SOUND_STORAGE_KEY) : null;
    if (value === 'true') return true;
    if (value === 'false') return false;
    return null;
  } catch {
    return null;
  }
}

export function setStoredInputSound(enabled: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(INPUT_SOUND_STORAGE_KEY, String(!!enabled));
    }
  } catch {
    /* storage may be unavailable */
  }
}
