import en from './en.json';
import zh from './zh.json';

export const BUILTIN_MESSAGES: Record<string, Record<string, string>> = { en, zh };
export const SUPPORTED_LANGUAGES = ['en', 'zh'] as const;

/** Any normalized language code (e.g. `en`, `zh`, or a community code with a supplied catalogue). */
export type KnownLanguage = string;
export type LanguageSetting = 'auto' | string;

export type TranslationCatalog = Record<string, Record<string, string>>;

export const LANG_STORAGE_KEY = 'duoscore.lang';

export interface Translator {
  lang: KnownLanguage;
  t(key: string, vars?: Record<string, string | number>): string;
}

/** Normalize a language tag; Chinese variants collapse to `zh`, others keep their primary subtag. */
export function normalizeLanguage(lang: string | null | undefined): KnownLanguage {
  const value = (lang ?? '').toLowerCase().replace(/_/g, '-').trim();
  if (!value) return 'en';
  if (value.startsWith('zh')) return 'zh';
  const primary = value.split('-')[0];
  return primary || 'en';
}

/** Default to English; detect Chinese from the browser's language preferences. */
export function detectBrowserLanguage(): KnownLanguage {
  try {
    if (typeof navigator !== 'undefined') {
      const candidates = [navigator.language, ...(navigator.languages ?? [])];
      for (const candidate of candidates) {
        if (candidate && normalizeLanguage(candidate) === 'zh') return 'zh';
      }
    }
  } catch {
    /* ignore */
  }
  return 'en';
}

export function getStoredLanguage(): KnownLanguage | null {
  try {
    const value = typeof localStorage !== 'undefined' ? localStorage.getItem(LANG_STORAGE_KEY) : null;
    if (!value) return null;
    return normalizeLanguage(value);
  } catch {
    return null;
  }
}

export function setStoredLanguage(lang: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(LANG_STORAGE_KEY, normalizeLanguage(lang));
  } catch {
    /* storage may be unavailable */
  }
}

/** Resolution order: manual choice (localStorage) → navigator.language → en. */
export function resolveLanguage(setting: LanguageSetting = 'auto'): KnownLanguage {
  if (setting && setting !== 'auto') return normalizeLanguage(setting);
  const stored = getStoredLanguage();
  if (stored) return stored;
  return detectBrowserLanguage();
}

export function mergeCatalog(base: Record<string, string>, extra?: Record<string, string>): Record<string, string> {
  return extra ? { ...base, ...extra } : base;
}

export function createTranslator(lang: string, extraCatalog?: TranslationCatalog): Translator {
  const resolved = normalizeLanguage(lang);
  const fallback = mergeCatalog(BUILTIN_MESSAGES.en, extraCatalog?.en);
  const builtin = BUILTIN_MESSAGES[resolved] ?? {};
  const primary = mergeCatalog(fallback, builtin);
  const messages = mergeCatalog(primary, extraCatalog?.[resolved]);
  return {
    lang: resolved,
    t(key: string, vars?: Record<string, string | number>): string {
      let text = messages[key] ?? fallback[key] ?? key;
      if (vars) {
        for (const [name, value] of Object.entries(vars)) {
          text = text.replace(new RegExp(`\\{${name}\\}`, 'g'), String(value));
        }
      }
      return text;
    },
  };
}
