import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const fromMarketplace = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@duoscore/core': fromMarketplace('../../packages/core/src/index.ts'),
      '@duoscore/render': fromMarketplace('../../packages/render/src/index.ts'),
      '@duoscore/player': fromMarketplace('../../packages/player/src/index.ts'),
      '@duoscore/editor': fromMarketplace('../../packages/editor/src/index.ts'),
      '@duoscore/plugins': fromMarketplace('../../packages/plugins/src/index.ts'),
      '@duoscore/io': fromMarketplace('../../packages/io/src/index.ts'),
    },
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
    sourcemap: false,
  },
});
