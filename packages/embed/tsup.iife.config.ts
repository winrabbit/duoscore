import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { duoscore: 'src/index.ts' },
  format: ['iife'],
  globalName: 'DuoScore',
  minify: true,
  sourcemap: false,
  dts: false,
  clean: false,
  platform: 'browser',
  target: 'es2020',
  treeshake: true,
  noExternal: [/^@duoscore\//],
});
