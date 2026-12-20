import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const fromLanding = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@duoscore/core': fromLanding('../../packages/core/src/index.ts'),
      '@duoscore/render': fromLanding('../../packages/render/src/index.ts'),
      '@duoscore/player': fromLanding('../../packages/player/src/index.ts'),
      '@duoscore/editor': fromLanding('../../packages/editor/src/index.ts'),
      '@duoscore/io': fromLanding('../../packages/io/src/index.ts'),
      '@duoscore/embed': fromLanding('../../packages/embed/src/index.ts'),
      '@duoscore/react': fromLanding('../../packages/react/src/index.tsx'),
    },
  },
  server: {
    proxy: {
      '/docs': {
        target: 'http://localhost:5174',
        changeOrigin: true,
      },
    },
  },
  preview: {
    proxy: {
      '/docs': {
        target: 'http://localhost:4174',
        changeOrigin: true,
      },
    },
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
    sourcemap: false,
  },
});
