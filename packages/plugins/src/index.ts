import { isValidExtensionNamespace } from '@duoscore/core';
import { EXTENSION_API_VERSION, type DuoScoreEditor, type EditorExtension } from '@duoscore/editor';

export const PLUGIN_REGISTRY_VERSION = 1;
export const PLUGIN_API_VERSION = EXTENSION_API_VERSION;
export const INSTALLED_PLUGINS_STORAGE_KEY = 'duoscore.marketplace.installed.v1';

export type PluginCapability =
  'score:read' | 'score:write' | 'render:overlay' | 'ui:toolbar' | 'ui:panel' | 'styles' | 'network' | (string & {});

export interface PluginLocalizedText {
  name?: string;
  description?: string;
}

export interface PluginPrice {
  type: 'free' | 'paid' | 'subscription';
  amount?: number;
  currency?: string;
  label?: string;
}

export interface PluginManifest {
  /** Extension namespace id; must match the loaded extension's id. */
  id: string;
  name: string;
  version: string;
  /** Editor extension API version the plugin targets. */
  apiVersion: number;
  /** Plugin module entry. Relative URLs resolve against the registry URL. */
  entry: string;
  description?: string;
  author?: string;
  license?: string;
  homepage?: string;
  /** Optional icon URL or short emoji/text glyph. */
  icon?: string;
  tags?: string[];
  capabilities?: PluginCapability[];
  /** Optional compatibility hints (e.g. `{ editor: '>=0.2.4' }`). */
  compatibility?: { editor?: string; [key: string]: string | undefined };
  /** Optional SHA-256 hex digest of the plugin entry file. */
  sha256?: string;
  official?: boolean;
  commercial?: boolean;
  price?: PluginPrice;
  locales?: Record<string, PluginLocalizedText>;
  status?: 'available' | 'coming-soon' | 'deprecated';
}

export interface PluginRegistry {
  version: number;
  plugins: PluginManifest[];
}

export interface PluginModuleContext {
  pluginId: string;
  version: string;
  manifest: PluginManifest;
}

export type PluginModuleFactory = (context: PluginModuleContext) => EditorExtension;

export interface PluginModule {
  createExtension?: PluginModuleFactory;
  extension?: EditorExtension;
  default?: EditorExtension | PluginModuleFactory;
}

export class PluginFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PluginFormatError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function optionalString(value: unknown, path: string): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw new PluginFormatError(`${path} must be a string`);
  return value;
}

function requiredString(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new PluginFormatError(`${path} must be a non-empty string`);
  }
  return value.trim();
}

function stringArray(value: unknown, path: string): string[] | undefined {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new PluginFormatError(`${path} must be an array of strings`);
  }
  return value.map((item) => item.trim()).filter(Boolean);
}

export function validatePluginManifest(value: unknown, path = 'plugin'): PluginManifest {
  if (!isRecord(value)) throw new PluginFormatError(`${path} must be an object`);
  const id = requiredString(value.id, `${path}.id`);
  if (!isValidExtensionNamespace(id)) {
    throw new PluginFormatError(`${path}.id must be a valid extension namespace (e.g. duoscore.ornaments)`);
  }
  const name = requiredString(value.name, `${path}.name`);
  const version = requiredString(value.version, `${path}.version`);
  const entry = requiredString(value.entry, `${path}.entry`);
  const apiVersion = value.apiVersion;
  if (typeof apiVersion !== 'number' || !Number.isInteger(apiVersion) || apiVersion <= 0) {
    throw new PluginFormatError(`${path}.apiVersion must be a positive integer`);
  }
  const manifest: PluginManifest = { id, name, version, apiVersion, entry };
  const description = optionalString(value.description, `${path}.description`);
  if (description !== undefined) manifest.description = description;
  const author = optionalString(value.author, `${path}.author`);
  if (author !== undefined) manifest.author = author;
  const license = optionalString(value.license, `${path}.license`);
  if (license !== undefined) manifest.license = license;
  const homepage = optionalString(value.homepage, `${path}.homepage`);
  if (homepage !== undefined) manifest.homepage = homepage;
  const icon = optionalString(value.icon, `${path}.icon`);
  if (icon !== undefined) manifest.icon = icon;
  const tags = stringArray(value.tags, `${path}.tags`);
  if (tags !== undefined) manifest.tags = tags;
  const capabilities = stringArray(value.capabilities, `${path}.capabilities`) as PluginCapability[] | undefined;
  if (capabilities !== undefined) manifest.capabilities = capabilities;
  const sha256 = optionalString(value.sha256, `${path}.sha256`);
  if (sha256 !== undefined) {
    if (!/^[0-9a-f]{64}$/i.test(sha256))
      throw new PluginFormatError(`${path}.sha256 must be a 64-character hex digest`);
    manifest.sha256 = sha256.toLowerCase();
  }
  if (value.official !== undefined) {
    if (typeof value.official !== 'boolean') throw new PluginFormatError(`${path}.official must be a boolean`);
    manifest.official = value.official;
  }
  if (value.commercial !== undefined) {
    if (typeof value.commercial !== 'boolean') throw new PluginFormatError(`${path}.commercial must be a boolean`);
    manifest.commercial = value.commercial;
  }
  if (value.compatibility !== undefined) {
    if (!isRecord(value.compatibility)) throw new PluginFormatError(`${path}.compatibility must be an object`);
    const compatibility: Record<string, string> = {};
    for (const [key, hint] of Object.entries(value.compatibility)) {
      if (hint === undefined) continue;
      if (typeof hint !== 'string') throw new PluginFormatError(`${path}.compatibility.${key} must be a string`);
      compatibility[key] = hint;
    }
    manifest.compatibility = compatibility;
  }
  if (value.price !== undefined) {
    if (!isRecord(value.price)) throw new PluginFormatError(`${path}.price must be an object`);
    const type = value.price.type;
    if (type !== 'free' && type !== 'paid' && type !== 'subscription') {
      throw new PluginFormatError(`${path}.price.type must be free, paid or subscription`);
    }
    const price: PluginPrice = { type };
    if (value.price.amount !== undefined) {
      if (typeof value.price.amount !== 'number' || !Number.isFinite(value.price.amount)) {
        throw new PluginFormatError(`${path}.price.amount must be a finite number`);
      }
      price.amount = value.price.amount;
    }
    if (value.price.currency !== undefined)
      price.currency = requiredString(value.price.currency, `${path}.price.currency`);
    if (value.price.label !== undefined) price.label = optionalString(value.price.label, `${path}.price.label`);
    manifest.price = price;
  }
  if (value.locales !== undefined) {
    if (!isRecord(value.locales)) throw new PluginFormatError(`${path}.locales must be an object`);
    const locales: Record<string, PluginLocalizedText> = {};
    for (const [locale, text] of Object.entries(value.locales)) {
      if (!isRecord(text)) throw new PluginFormatError(`${path}.locales.${locale} must be an object`);
      const localized: PluginLocalizedText = {};
      const localizedName = optionalString(text.name, `${path}.locales.${locale}.name`);
      if (localizedName !== undefined) localized.name = localizedName;
      const localizedDescription = optionalString(text.description, `${path}.locales.${locale}.description`);
      if (localizedDescription !== undefined) localized.description = localizedDescription;
      locales[locale] = localized;
    }
    manifest.locales = locales;
  }
  if (value.status !== undefined) {
    if (value.status !== 'available' && value.status !== 'coming-soon' && value.status !== 'deprecated') {
      throw new PluginFormatError(`${path}.status must be available, coming-soon or deprecated`);
    }
    manifest.status = value.status;
  }
  return manifest;
}

export function validatePluginRegistry(value: unknown): PluginRegistry {
  if (!isRecord(value)) throw new PluginFormatError('Plugin registry must be an object');
  const version =
    typeof value.version === 'number' && Number.isFinite(value.version) ? value.version : PLUGIN_REGISTRY_VERSION;
  if (!Array.isArray(value.plugins)) throw new PluginFormatError('Plugin registry plugins must be an array');
  const plugins: PluginManifest[] = [];
  const seen = new Set<string>();
  value.plugins.forEach((entry, index) => {
    const manifest = validatePluginManifest(entry, `plugins[${index}]`);
    if (seen.has(manifest.id)) throw new PluginFormatError(`Duplicate plugin id "${manifest.id}"`);
    seen.add(manifest.id);
    plugins.push(manifest);
  });
  return { version, plugins };
}

function parseVersion(version: string): number[] {
  return version
    .replace(/^v/i, '')
    .split('-')[0]
    .split('.')
    .map((part) => Number(part))
    .map((part) => (Number.isFinite(part) ? part : 0));
}

function compareVersions(a: string, b: string): number {
  const av = parseVersion(a);
  const bv = parseVersion(b);
  const length = Math.max(av.length, bv.length);
  for (let i = 0; i < length; i++) {
    const diff = (av[i] ?? 0) - (bv[i] ?? 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

/** Minimal semver range matcher for compatibility hints: `>=0.2.4`, `^0.2.0`, `~0.2.3`, exact, space/comma = AND. */
export function satisfiesVersionRange(version: string, range: string): boolean {
  const tokens = range
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);
  if (tokens.length === 0) return true;
  for (const token of tokens) {
    const match = /^(>=|<=|>|<|=|\^|~)?\s*(.+)$/.exec(token);
    if (!match) return false;
    const op = match[1] ?? '=';
    const target = match[2];
    const cmp = compareVersions(version, target);
    if (op === '>=' && cmp < 0) return false;
    if (op === '>' && cmp <= 0) return false;
    if (op === '<=' && cmp > 0) return false;
    if (op === '<' && cmp >= 0) return false;
    if (op === '=' && cmp !== 0) return false;
    if (op === '^') {
      const [major, minor] = parseVersion(target);
      const upper = major > 0 ? `${major + 1}.0.0` : `${major}.${(minor ?? 0) + 1}.0`;
      if (cmp < 0 || compareVersions(version, upper) >= 0) return false;
    }
    if (op === '~') {
      const [major, minor] = parseVersion(target);
      const upper = `${major}.${(minor ?? 0) + 1}.0`;
      if (cmp < 0 || compareVersions(version, upper) >= 0) return false;
    }
  }
  return true;
}

export interface CompatibilityResult {
  ok: boolean;
  reason?: string;
}

export function checkPluginCompatibility(
  manifest: PluginManifest,
  options: { apiVersion?: number; editorVersion?: string } = {},
): CompatibilityResult {
  const apiVersion = options.apiVersion ?? PLUGIN_API_VERSION;
  if (manifest.apiVersion !== apiVersion) {
    return {
      ok: false,
      reason: `Plugin requires extension API v${manifest.apiVersion}, editor supports v${apiVersion}`,
    };
  }
  const editorRange = manifest.compatibility?.editor;
  if (editorRange && options.editorVersion && !satisfiesVersionRange(options.editorVersion, editorRange)) {
    return {
      ok: false,
      reason: `Plugin requires editor ${editorRange} (current ${options.editorVersion})`,
    };
  }
  return { ok: true };
}

export function resolvePluginEntry(manifest: PluginManifest, registryUrl?: string): string {
  if (/^https?:\/\//i.test(manifest.entry) || manifest.entry.startsWith('/')) {
    return manifest.entry.startsWith('/') && registryUrl
      ? new URL(manifest.entry, registryUrl).toString()
      : manifest.entry;
  }
  if (!registryUrl) throw new PluginFormatError('A registry URL is required to resolve a relative plugin entry');
  return new URL(manifest.entry, registryUrl).toString();
}

export async function fetchPluginRegistry(registryUrl: string, fetcher: typeof fetch = fetch): Promise<PluginRegistry> {
  // Always revalidate the registry so stale cached manifests never pair with a newer plugin bundle hash.
  const response = await fetcher(registryUrl, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Failed to load plugin registry (HTTP ${response.status})`);
  return validatePluginRegistry(await response.json());
}

async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const crypto = globalThis.crypto;
  if (!crypto?.subtle) throw new Error('SHA-256 verification is not available in this environment');
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

/** Verify that the bytes of a plugin entry file match an expected SHA-256 hex digest. */
export async function verifyPluginSha256(bytes: ArrayBuffer, expected: string): Promise<boolean> {
  const actual = await sha256Hex(bytes);
  return actual === expected.toLowerCase();
}

async function dynamicImport(url: string): Promise<unknown> {
  return import(/* @vite-ignore */ url);
}

export async function loadPluginModule(
  url: string,
  options: { sha256?: string; fetcher?: typeof fetch; importModule?: (url: string) => Promise<unknown> } = {},
): Promise<unknown> {
  if (options.importModule) return options.importModule(url);
  if (!options.sha256) return dynamicImport(url);
  const fetcher = options.fetcher ?? fetch;
  const response = await fetcher(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Failed to download plugin (HTTP ${response.status})`);
  const bytes = await response.arrayBuffer();
  if (!(await verifyPluginSha256(bytes, options.sha256))) {
    throw new Error('Plugin integrity check failed (SHA-256 mismatch)');
  }
  if (typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    // SHA-256 is verified; environments without Blob URLs can fall back to direct import.
    return dynamicImport(url);
  }
  const blobUrl = URL.createObjectURL(new Blob([bytes], { type: 'text/javascript' }));
  try {
    return await dynamicImport(blobUrl);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

export function extensionFromPluginModule(module: unknown, context: PluginModuleContext): EditorExtension {
  if (!isRecord(module)) throw new PluginFormatError('Plugin module did not export an object');
  const candidate =
    typeof module.createExtension === 'function'
      ? (module.createExtension as PluginModuleFactory)(context)
      : (module.extension ??
        (typeof module.default === 'function' ? (module.default as PluginModuleFactory)(context) : module.default));
  if (!isRecord(candidate) || typeof candidate.id !== 'string' || typeof candidate.activate !== 'function') {
    throw new PluginFormatError('Plugin module must export an EditorExtension or createExtension(context) factory');
  }
  const extension = candidate as unknown as EditorExtension;
  if (extension.id !== context.pluginId) {
    throw new PluginFormatError(
      `Plugin extension id "${extension.id}" does not match manifest id "${context.pluginId}"`,
    );
  }
  return extension;
}

export interface LoadedPlugin {
  manifest: PluginManifest;
  extension: EditorExtension;
}

export interface PluginManagerOptions {
  editor: DuoScoreEditor;
  registryUrl: string;
  fetcher?: typeof fetch;
  importModule?: (url: string) => Promise<unknown>;
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  storageKey?: string;
  editorVersion?: string;
  onError?: (error: unknown, context?: { pluginId?: string; phase?: string }) => void;
}

export interface PluginManager {
  readonly registryUrl: string;
  getInstalledIds(): string[];
  getLoadedPlugins(): LoadedPlugin[];
  isInstalled(id: string): boolean;
  fetchRegistry(): Promise<PluginRegistry>;
  install(target: PluginManifest | string): Promise<LoadedPlugin>;
  uninstall(id: string): Promise<boolean>;
  restoreInstalled(): Promise<LoadedPlugin[]>;
  destroy(): void;
}

interface LoadedEntry extends LoadedPlugin {
  uninstall: () => void;
}

export function createPluginManager(options: PluginManagerOptions): PluginManager {
  const fetcher = options.fetcher ?? fetch;
  const storageKey = options.storageKey ?? INSTALLED_PLUGINS_STORAGE_KEY;
  const storage =
    options.storage === undefined ? (typeof localStorage !== 'undefined' ? localStorage : null) : options.storage;
  const loaded = new Map<string, LoadedEntry>();
  let registryCache: PluginRegistry | null = null;

  const reportError = (error: unknown, context?: { pluginId?: string; phase?: string }): void => {
    try {
      options.onError?.(error, context);
    } catch {
      /* ignore error handler failures */
    }
  };

  const readInstalledIds = (): string[] => {
    if (!storage) return [];
    try {
      const raw = storage.getItem(storageKey);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((id): id is string => typeof id === 'string');
    } catch {
      return [];
    }
  };

  const writeInstalledIds = (ids: string[]): void => {
    if (!storage) return;
    try {
      storage.setItem(storageKey, JSON.stringify(Array.from(new Set(ids))));
    } catch {
      /* storage may be unavailable */
    }
  };

  const installManifest = async (manifest: PluginManifest): Promise<LoadedPlugin> => {
    const validated = validatePluginManifest(manifest);
    const existing = loaded.get(validated.id);
    if (existing) return { manifest: existing.manifest, extension: existing.extension };
    if (validated.status === 'coming-soon' || validated.status === 'deprecated') {
      throw new Error(`Plugin "${validated.id}" is not available for installation`);
    }
    const compatibility = checkPluginCompatibility(validated, {
      apiVersion: PLUGIN_API_VERSION,
      editorVersion: options.editorVersion,
    });
    if (!compatibility.ok) throw new Error(compatibility.reason ?? `Plugin "${validated.id}" is incompatible`);
    const entryUrl = resolvePluginEntry(validated, options.registryUrl);
    const module = await loadPluginModule(entryUrl, {
      sha256: validated.sha256,
      fetcher,
      importModule: options.importModule,
    });
    const extension = extensionFromPluginModule(module, {
      pluginId: validated.id,
      version: validated.version,
      manifest: validated,
    });
    const uninstallExtension = options.editor.registerExtension(extension);
    loaded.set(validated.id, { manifest: validated, extension, uninstall: uninstallExtension });
    const ids = readInstalledIds();
    if (!ids.includes(validated.id)) writeInstalledIds([...ids, validated.id]);
    return { manifest: validated, extension };
  };

  const manager: PluginManager = {
    registryUrl: options.registryUrl,
    getInstalledIds: () => readInstalledIds(),
    getLoadedPlugins: () => Array.from(loaded.values()).map(({ manifest, extension }) => ({ manifest, extension })),
    isInstalled: (id) => loaded.has(id),
    async fetchRegistry() {
      const registry = await fetchPluginRegistry(options.registryUrl, fetcher);
      registryCache = registry;
      return registry;
    },
    async install(target) {
      const manifest =
        typeof target === 'string'
          ? (registryCache ?? (await manager.fetchRegistry())).plugins.find((plugin) => plugin.id === target)
          : target;
      if (!manifest) throw new Error(`Plugin "${target}" was not found in the registry`);
      return installManifest(manifest);
    },
    async uninstall(id) {
      const entry = loaded.get(id);
      if (entry) {
        entry.uninstall();
        loaded.delete(id);
      }
      const ids = readInstalledIds().filter((installedId) => installedId !== id);
      writeInstalledIds(ids);
      return !!entry;
    },
    async restoreInstalled() {
      const ids = readInstalledIds();
      if (ids.length === 0) return [];
      const registry = registryCache ?? (await manager.fetchRegistry());
      const restored: LoadedPlugin[] = [];
      for (const id of ids) {
        const manifest = registry.plugins.find((plugin) => plugin.id === id);
        if (!manifest) {
          reportError(new Error(`Installed plugin "${id}" is no longer in the registry`), {
            pluginId: id,
            phase: 'restore',
          });
          continue;
        }
        try {
          restored.push(await installManifest(manifest));
        } catch (error) {
          reportError(error, { pluginId: id, phase: 'restore' });
        }
      }
      return restored;
    },
    destroy() {
      for (const entry of loaded.values()) {
        try {
          entry.uninstall();
        } catch (error) {
          reportError(error, { pluginId: entry.manifest.id, phase: 'destroy' });
        }
      }
      loaded.clear();
    },
  };

  return manager;
}
