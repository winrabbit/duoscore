import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const pkg = (name: string) => `${rootDir}packages/${name}/src/index.ts`;

export default defineConfig({
  resolve: {
    alias: {
      '@duoscore/core': pkg('core'),
      '@duoscore/render': pkg('render'),
      '@duoscore/player': pkg('player'),
      '@duoscore/editor': pkg('editor'),
      '@duoscore/plugins': pkg('plugins'),
      '@duoscore/plugin-ornaments': pkg('plugin-ornaments'),
      '@duoscore/plugin-pitch': pkg('plugin-pitch'),
      '@duoscore/plugin-duration': pkg('plugin-duration'),
      '@duoscore/io': pkg('io'),
      '@duoscore/embed': pkg('embed'),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['packages/**/src/**/*.test.ts', 'packages/**/test/**/*.test.ts'],
    setupFiles: ['./vitest.setup.ts'],
    restoreMocks: true,
  },
});
