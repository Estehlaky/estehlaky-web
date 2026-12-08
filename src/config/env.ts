import { validateEnv } from './validateEnv';

/**
 * The app's configuration, read once from the Vite environment for the current mode
 * (.env, then .env.<mode>, then local overrides). Only VITE_-prefixed variables reach the browser,
 * and everything in them is public: never put secrets here.
 *
 * Nothing throws on import. An invalid configuration yields safe defaults plus `envErrors`,
 * and main.tsx shows a clear screen instead of starting the app.
 */
const result = validateEnv(import.meta.env as Record<string, string | undefined>, import.meta.env.MODE);

export const env = result.env;
export const envErrors = result.errors;

/** Last two labels of a host ("app.stg.example.com" and "api.stg.example.com" share "example.com"). Advisory only. */
const registrable = (host: string) => host.split('.').slice(-2).join('.');

const warnings = [...result.warnings];
// The API's refresh cookie only works when the app and the API are on the same site.
if (env.apiBaseUrl && typeof location !== 'undefined') {
  const apiHost = new URL(env.apiBaseUrl).hostname;
  if (registrable(apiHost) !== registrable(location.hostname)) {
    warnings.push(
      `The API (${apiHost}) is not on the same site as this app (${location.hostname}). Browsers block or drop cross-site cookies, ` +
        'so people may be signed out at random. Put the API on a subdomain of the app, or serve both from one origin.',
    );
  }
}
export const envWarnings = warnings;
export const appVersion: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';
