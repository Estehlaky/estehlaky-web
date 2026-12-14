/// <reference types="vite/client" />

/** Every variable is public (it ends up in the browser bundle). See src/config/validateEnv.ts for the rules. */
interface ImportMetaEnv {
  readonly VITE_APP_ENV?: 'development' | 'staging' | 'production';
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_SHOW_ENV_BADGE?: 'true' | 'false';
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  readonly VITE_MICROSOFT_CLIENT_ID?: string;
  readonly VITE_MICROSOFT_TENANT_ID?: string;
  /** Read by vite.config.ts only. */
  readonly VITE_DEV_PROXY_TARGET?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Injected by vite.config.ts from package.json. */
declare const __APP_VERSION__: string;
