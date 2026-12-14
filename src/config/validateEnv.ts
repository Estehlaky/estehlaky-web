/**
 * One source of truth for configuration rules. It is imported by vite.config.ts (so a bad build fails before it ships)
 * and by the running app (so a bad deployment shows a clear message instead of a blank page).
 * Pure TypeScript: no DOM, no Vite APIs.
 */
export type AppEnv = 'development' | 'staging' | 'production';

export interface AppConfig {
  /** Which stage this build is for. */
  appEnv: AppEnv;
  /** API origin without a trailing slash. Empty means same origin (dev proxy or reverse proxy). */
  apiBaseUrl: string;
  /** Show a small stage badge in the UI. On by default everywhere except production. */
  showEnvBadge: boolean;
  /** OAuth client id for "Continue with Google". Empty switches the button off. */
  googleClientId: string;
  /** Application (client) id for "Continue with Microsoft". Empty switches the button off. */
  microsoftClientId: string;
  /** "common", "organizations", "consumers" or one tenant id. Must match the API's ExternalAuth:Microsoft:TenantId. */
  microsoftTenantId: string;
}

export interface EnvResult {
  env: AppConfig;
  errors: string[];
  warnings: string[];
}

type Raw = Record<string, string | undefined>;

const APP_ENVS: readonly AppEnv[] = ['development', 'staging', 'production'];
const STANDARD_MODES = new Set<string>(APP_ENVS);

const stageForMode = (mode?: string): AppEnv => (mode === 'production' ? 'production' : mode === 'staging' ? 'staging' : 'development');

/** Catches copy-pasted placeholders such as https://api.example.com before they reach a real build. */
const isPlaceholderHost = (host: string): boolean => /(^|\.)example\.(com|org|net)$/i.test(host) || /^(your|my)-/i.test(host);

export function validateEnv(raw: Raw, mode?: string): EnvResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // --- stage
  const expected = stageForMode(mode);
  let appEnv: AppEnv = expected;
  const declared = raw.VITE_APP_ENV?.trim();
  if (declared) {
    if (!(APP_ENVS as readonly string[]).includes(declared)) {
      errors.push(`VITE_APP_ENV must be one of ${APP_ENVS.join(', ')} (got "${declared}").`);
    } else {
      appEnv = declared as AppEnv;
      // A standard mode must load its own stage file; this stops a staging build that picked up production values.
      if (mode && STANDARD_MODES.has(mode) && appEnv !== mode) {
        errors.push(`VITE_APP_ENV is "${appEnv}" but the build mode is "${mode}". Check the .env.${mode} file.`);
      }
    }
  }

  // --- API origin
  const rawUrl = (raw.VITE_API_BASE_URL ?? '').trim();
  let apiBaseUrl = '';
  if (rawUrl === '') {
    if (appEnv !== 'development') {
      errors.push('VITE_API_BASE_URL is required for staging and production. Use the API origin, or "/" when the API is served from the same origin.');
    }
  } else if (rawUrl !== '/') {
    try {
      const url = new URL(rawUrl);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') {
        errors.push('VITE_API_BASE_URL must start with https:// (or http:// in development).');
      } else if (appEnv === 'production' && url.protocol !== 'https:') {
        errors.push('VITE_API_BASE_URL must use https:// in production.');
      } else if (appEnv !== 'development' && url.protocol !== 'https:') {
        warnings.push('VITE_API_BASE_URL is not https; Secure cookies will not work.');
      }
      if (url.pathname !== '/' || url.search || url.hash) {
        errors.push('VITE_API_BASE_URL must be an origin only, for example https://api.example.com (no path or query).');
      }
      if (appEnv !== 'development' && isPlaceholderHost(url.hostname)) {
        errors.push(`VITE_API_BASE_URL still contains a placeholder host (${url.hostname}). Set the real API address for ${appEnv}.`);
      }
      apiBaseUrl = url.origin;
    } catch {
      errors.push(`VITE_API_BASE_URL is not a valid URL (got "${rawUrl}").`);
    }
  }

  // --- stage badge
  const badgeRaw = raw.VITE_SHOW_ENV_BADGE?.trim().toLowerCase();
  let showEnvBadge = appEnv !== 'production';
  if (badgeRaw === 'true' || badgeRaw === 'false') {
    showEnvBadge = badgeRaw === 'true';
  } else if (badgeRaw) {
    errors.push(`VITE_SHOW_ENV_BADGE must be "true" or "false" (got "${badgeRaw}").`);
  }

  // --- social sign-in (public identifiers, never secrets; they must equal the API's ExternalAuth settings)
  const googleClientId = (raw.VITE_GOOGLE_CLIENT_ID ?? '').trim();
  if (googleClientId && !/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(googleClientId)) {
    errors.push('VITE_GOOGLE_CLIENT_ID does not look like a Google client id (it ends with .apps.googleusercontent.com).');
  }
  const guid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const microsoftClientId = (raw.VITE_MICROSOFT_CLIENT_ID ?? '').trim();
  if (microsoftClientId && !guid.test(microsoftClientId)) {
    errors.push('VITE_MICROSOFT_CLIENT_ID must be the Application (client) ID from the Entra app registration, a GUID.');
  }
  const tenant = (raw.VITE_MICROSOFT_TENANT_ID ?? '').trim();
  if (tenant && !['common', 'organizations', 'consumers'].includes(tenant) && !guid.test(tenant)) {
    errors.push('VITE_MICROSOFT_TENANT_ID must be "common", "organizations", "consumers" or a tenant id (a GUID).');
  }
  const microsoftTenantId = tenant || 'common';

  // --- dev proxy (only read by the dev server, but a typo should still be reported)
  const proxy = raw.VITE_DEV_PROXY_TARGET?.trim();
  if (proxy) {
    try {
      new URL(proxy);
    } catch {
      errors.push(`VITE_DEV_PROXY_TARGET is not a valid URL (got "${proxy}").`);
    }
  }

  return { env: { appEnv, apiBaseUrl, showEnvBadge, googleClientId, microsoftClientId, microsoftTenantId }, errors, warnings };
}
