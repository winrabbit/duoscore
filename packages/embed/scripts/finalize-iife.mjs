import { readdirSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const files = readdirSync(dist);
const candidate = files.find(
  (file) =>
    file.endsWith('.js') &&
    file !== 'index.js' &&
    file !== 'duoscore.min.js' &&
    (file.startsWith('duoscore') || file.includes('.global.')) &&
    statSync(join(dist, file)).isFile(),
);
if (!candidate) {
  console.error('Could not find IIFE bundle to finalize. Files:', files.join(', '));
  process.exit(1);
}
renameSync(join(dist, candidate), join(dist, 'duoscore.min.js'));
console.log(`[@duoscore/embed] finalized dist/duoscore.min.js (from ${candidate})`);
