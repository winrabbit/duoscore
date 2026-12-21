import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyScore } from '@duoscore/core';
import { createEditor, type DuoScoreEditor, type EditorExtension } from '@duoscore/editor';
import {
  PLUGIN_API_VERSION,
  PluginFormatError,
  checkPluginCompatibility,
  createPluginManager,
  extensionFromPluginModule,
  fetchPluginRegistry,
  satisfiesVersionRange,
  validatePluginManifest,
  validatePluginRegistry,
  verifyPluginSha256,
  type PluginManifest,
} from '../src';

function memoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    dump: () => Object.fromEntries(store),
  };
}

const baseManifest: PluginManifest = {
  id: 'com.example.notes',
  name: 'Example Notes',
  version: '1.0.0',
  apiVersion: PLUGIN_API_VERSION,
  entry: './com.example.notes/index.js',
  description: 'Test plugin',
};

function exampleExtension(): EditorExtension {
  return {
    id: 'com.example.notes',
    activate(api) {
      api.registerToolbarAction({
        id: 'mark',
        label: 'Mark',
        onActivate: () => {
          api.updateScore('Mark note', (draft) => {
            draft.extensions = {
              ...(draft.extensions ?? {}),
              'com.example.notes': { version: 1, data: { marked: true } },
            };
          });
        },
      });
    },
    render: () => '<text class="example-plugin-layer">example</text>',
  };
}

function fakeRegistryResponse(plugins: PluginManifest[]): typeof fetch {
  return vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ version: 1, plugins }),
  })) as unknown as typeof fetch;
}

describe('plugin manifest and registry', () => {
  it('validates manifests and registries', () => {
    const manifest = validatePluginManifest({
      ...baseManifest,
      tags: ['notation', ' test '],
      capabilities: ['score:write', 'render:overlay'],
      compatibility: { editor: '>=0.2.4' },
      price: { type: 'free' },
      locales: { zh: { name: '示例', description: '描述' } },
      sha256: 'A'.repeat(64),
    });
    expect(manifest.id).toBe('com.example.notes');
    expect(manifest.tags).toEqual(['notation', 'test']);
    expect(manifest.sha256).toBe('a'.repeat(64));
    expect(manifest.locales?.zh.name).toBe('示例');

    expect(() => validatePluginManifest({ ...baseManifest, id: 'Bad Id' })).toThrow(PluginFormatError);
    expect(() => validatePluginManifest({ ...baseManifest, name: '' })).toThrow(PluginFormatError);
    expect(() => validatePluginManifest({ ...baseManifest, apiVersion: 0 })).toThrow(PluginFormatError);
    expect(() => validatePluginManifest({ ...baseManifest, sha256: 'short' })).toThrow(PluginFormatError);
    expect(() => validatePluginManifest({ ...baseManifest, price: { type: 'unknown' } })).toThrow(PluginFormatError);
    expect(() =>
      validatePluginRegistry({
        version: 1,
        plugins: [baseManifest, { ...baseManifest, name: 'Duplicate' }],
      }),
    ).toThrow(/Duplicate plugin id/);
    expect(validatePluginRegistry({ version: 1, plugins: [baseManifest] }).plugins).toHaveLength(1);
  });

  it('checks API and editor compatibility ranges', () => {
    expect(checkPluginCompatibility(baseManifest, { apiVersion: 1 }).ok).toBe(true);
    expect(checkPluginCompatibility({ ...baseManifest, apiVersion: 2 }, { apiVersion: 1 }).ok).toBe(false);
    const ranged = { ...baseManifest, compatibility: { editor: '>=0.2.4 <0.4.0' } };
    expect(checkPluginCompatibility(ranged, { editorVersion: '0.2.3' }).ok).toBe(false);
    expect(checkPluginCompatibility(ranged, { editorVersion: '0.2.4' }).ok).toBe(true);
    expect(checkPluginCompatibility(ranged, { editorVersion: '0.3.0' }).ok).toBe(true);
    expect(checkPluginCompatibility(ranged, { editorVersion: '0.4.0' }).ok).toBe(false);
    expect(satisfiesVersionRange('0.2.9', '^0.2.0')).toBe(true);
    expect(satisfiesVersionRange('0.3.0', '^0.2.0')).toBe(false);
    expect(satisfiesVersionRange('1.4.0', '^1.2.0')).toBe(true);
    expect(satisfiesVersionRange('1.2.5', '~1.2.0')).toBe(true);
    expect(satisfiesVersionRange('1.3.0', '~1.2.0')).toBe(false);
  });

  it('verifies SHA-256 digests and rejects mismatches', async () => {
    const bytes = new TextEncoder().encode('abc').buffer;
    await expect(
      verifyPluginSha256(bytes, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'),
    ).resolves.toBe(true);
    await expect(verifyPluginSha256(bytes, '0'.repeat(64))).resolves.toBe(false);
  });
});

describe('plugin manager', () => {
  let container: HTMLDivElement;
  let editor: DuoScoreEditor | null = null;

  afterEach(() => {
    editor?.destroy();
    editor = null;
    container?.remove();
    document.body.innerHTML = '';
  });

  it('installs, persists, restores and uninstalls runtime extensions', async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    editor = createEditor({ container, score: createEmptyScore(), lang: 'en' });
    const root = (editor as unknown as { root: HTMLElement }).root;
    const scoreEl = (editor as unknown as { scoreEl: HTMLElement }).scoreEl;
    const storage = memoryStorage();
    const fetcher = fakeRegistryResponse([baseManifest]);
    const importModule = vi.fn(async () => ({ createExtension: () => exampleExtension() }));
    const manager = createPluginManager({
      editor,
      registryUrl: 'https://plugins.example/registry.json',
      fetcher,
      importModule,
      storage,
      editorVersion: '0.2.4',
    });

    const registry = await manager.fetchRegistry();
    expect(registry.plugins).toHaveLength(1);
    expect(manager.getInstalledIds()).toEqual([]);

    const loaded = await manager.install('com.example.notes');
    expect(loaded.manifest.id).toBe('com.example.notes');
    expect(importModule).toHaveBeenCalledWith('https://plugins.example/com.example.notes/index.js');
    expect(editor.getExtensions()).toEqual(['com.example.notes']);
    expect(manager.isInstalled('com.example.notes')).toBe(true);
    expect(storage.getItem('duoscore.marketplace.installed.v1')).toBe('["com.example.notes"]');
    expect(root.querySelector('[data-action="ext:com.example.notes:mark"]')).toBeTruthy();
    expect(scoreEl.querySelector('.example-plugin-layer')).toBeTruthy();

    (root.querySelector('[data-action="ext:com.example.notes:mark"]') as HTMLButtonElement).click();
    expect(editor.getScore().extensions?.['com.example.notes']).toEqual({ version: 1, data: { marked: true } });

    // Installing again returns the existing loaded plugin.
    expect((await manager.install(baseManifest)).extension.id).toBe('com.example.notes');
    expect(importModule).toHaveBeenCalledTimes(1);

    // Uninstall removes editor registration, DOM hooks and stored preference.
    expect(await manager.uninstall('com.example.notes')).toBe(true);
    expect(editor.getExtensions()).toEqual([]);
    expect(root.querySelector('[data-action="ext:com.example.notes:mark"]')).toBeNull();
    expect(scoreEl.querySelector('.example-plugin-layer')).toBeNull();
    expect(storage.getItem('duoscore.marketplace.installed.v1')).toBe('[]');

    // A new manager restores installed plugins from storage + registry.
    await manager.install(baseManifest);
    manager.destroy();
    expect(editor.getExtensions()).toEqual([]);
    const secondImport = vi.fn(async () => ({ extension: exampleExtension() }));
    const restored = createPluginManager({
      editor,
      registryUrl: 'https://plugins.example/registry.json',
      fetcher,
      importModule: secondImport,
      storage,
    });
    const loadedAgain = await restored.restoreInstalled();
    expect(loadedAgain).toHaveLength(1);
    expect(editor.getExtensions()).toEqual(['com.example.notes']);
    restored.destroy();
    expect(editor.getExtensions()).toEqual([]);
  });

  it('rejects incompatible, mismatched and unavailable plugins', async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    editor = createEditor({ container, score: createEmptyScore(), lang: 'en' });
    const storage = memoryStorage();
    const manager = createPluginManager({
      editor,
      registryUrl: 'https://plugins.example/registry.json',
      fetcher: fakeRegistryResponse([baseManifest]),
      importModule: async () => ({ extension: exampleExtension() }),
      storage,
    });
    await expect(manager.install({ ...baseManifest, apiVersion: 99 })).rejects.toThrow(/requires extension API/);
    await expect(manager.install({ ...baseManifest, status: 'coming-soon' })).rejects.toThrow(/not available/);
    await expect(manager.install('missing.plugin')).rejects.toThrow(/not found/);
    const badModule = { extension: { ...exampleExtension(), id: 'other.plugin' } };
    expect(() =>
      extensionFromPluginModule(badModule, { pluginId: 'com.example.notes', version: '1.0.0', manifest: baseManifest }),
    ).toThrow(/does not match manifest id/);
    manager.destroy();
  });

  it('fetches and validates hosted registries', async () => {
    const registry = await fetchPluginRegistry(
      'https://plugins.example/registry.json',
      fakeRegistryResponse([baseManifest]),
    );
    expect(registry.plugins[0].id).toBe('com.example.notes');
    const badFetch = vi.fn(async () => ({ ok: false, status: 503 })) as unknown as typeof fetch;
    await expect(fetchPluginRegistry('https://plugins.example/registry.json', badFetch)).rejects.toThrow(/HTTP 503/);
  });
});
