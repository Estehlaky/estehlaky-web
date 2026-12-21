
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import mkcert from 'vite-plugin-mkcert';
import { validateEnv } from './src/config/validateEnv';

/** Keep staging and development builds out of search engines. */
const noIndex = (): Plugin => ({
  name: 'noindex-non-production',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { name: 'robots', content: 'noindex, nofollow' },
      injectTo: 'head',
    },
  ],
});

/**
 * Stages are Vite modes: development | staging | production.
 */
export default defineConfig(({ mode, isPreview, command }) => {
  const raw = loadEnv(mode, process.cwd(), 'VITE_');
  const { env, errors, warnings } = validateEnv(raw, mode);

  warnings.forEach((warning) =>
    console.warn(`[env:${mode}] warning: ${warning}`)
  );

  if (errors.length > 0) {
    throw new Error(
      `Invalid environment for mode "${mode}":\n - ${errors.join('\n - ')}\nFix .env.${mode} (or .env.${mode}.local) and try again.`
    );
  }

  // Browser requests go through Vite, which forwards them to the backend.
  const proxy = {
    '/hubs': { target: raw.VITE_DEV_PROXY_TARGET || 'https://estehlaky.runasp.net', changeOrigin: true, secure: true },
    '/api': {
      target:
        raw.VITE_DEV_PROXY_TARGET || 'https://estehlaky.runasp.net',
      changeOrigin: true,
      secure: true,
    },
  };

  return {
    plugins: [
      react(),
      ...(env.appEnv === 'production' ? [] : [noIndex()]),
      ...(command === 'serve' && !isPreview ? [mkcert()] : []),
    ],

    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },

    define: {
      __APP_VERSION__: JSON.stringify(
        process.env.npm_package_version ?? '0.0.0'
      ),
    },

    server: {
      host: 'localhost',
      port: 5173,
      https: isPreview ? undefined : {},
      proxy,
    },

    preview: {
      port: 4173,
      proxy,
    },

    build: {
      outDir:
        mode === 'production' ? 'dist' : `dist-${mode}`,
      sourcemap: env.appEnv === 'production' ? false : true,
    },
  };
});
