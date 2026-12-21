import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const marketplaceDir = resolve(scriptDir, '..');
const repoRoot = resolve(marketplaceDir, '../..');
const publicDir = resolve(marketplaceDir, 'public');

async function copyPlugin(packageName, pluginId) {
  const packageDir = resolve(repoRoot, 'packages', packageName);
  const manifest = JSON.parse(await readFile(resolve(packageDir, 'manifest.json'), 'utf8'));
  const distFile = resolve(packageDir, 'dist/index.js');
  let bytes;
  try {
    bytes = await readFile(distFile);
  } catch {
    throw new Error(`Missing ${distFile}. Build @duoscore packages before building the marketplace.`);
  }
  const entry = `./${pluginId}/index.js`;
  const targetDir = resolve(publicDir, 'plugins', pluginId);
  await mkdir(targetDir, { recursive: true });
  await writeFile(resolve(targetDir, 'index.js'), bytes);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  return { ...manifest, entry, sha256 };
}

async function main() {
  const plugins = [
    await copyPlugin('plugin-ornaments', 'duoscore.ornaments'),
    await copyPlugin('plugin-pitch', 'duoscore.pitch'),
    await copyPlugin('plugin-duration', 'duoscore.duration'),
  ];
  const registry = { version: 1, plugins };
  await mkdir(resolve(publicDir, 'plugins'), { recursive: true });
  await writeFile(resolve(publicDir, 'plugins/registry.json'), JSON.stringify(registry, null, 2) + '\n');
}

await main();
