/// <reference types="vite/client" />

declare const __DUOSCORE_VERSION__: string;

interface ImportMetaEnv {
  readonly VITE_DOCS_URL?: string;
  readonly VITE_GITHUB_URL?: string;
  readonly VITE_LIVE_URL?: string;
  readonly VITE_MARKETPLACE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
