import { appVersion, env } from '@/config/env';

const LABEL = { development: 'Development', staging: 'Staging', production: 'Production' } as const;

/** Tells testers which stage they are on. Hidden in production unless VITE_SHOW_ENV_BADGE=true. */
export function EnvBadge() {
  if (!env.showEnvBadge) return null;
  return (
    <span className={`env-badge env-badge-${env.appEnv}`} title={`Version ${appVersion}`}>
      {LABEL[env.appEnv]}
    </span>
  );
}
