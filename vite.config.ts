
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv, type Plugin, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';
import mkcert from 'vite-plugin-mkcert';
import { validateEnv } from './src/config/validateEnv';

/** Discover the login chunk at build time so boot.js can start its downloads on the login route. */
const loginHints = (): Plugin => ({
  name: 'login-module-hints',
  apply: 'build',
  transformIndexHtml(html, { bundle }) {
    if (!bundle) return html;
    const chunks = Object.values(bundle).filter(file => file.type === 'chunk');
    const login = chunks.find(file => file.moduleIds.some(id => id.endsWith('/src/features/auth/LoginPage.tsx')));
    const main = chunks.find(file => file.isEntry);
    if (!login || !main) return html;
    const initial = new Set([main.fileName, ...main.imports]);
    const paths = [login.fileName, ...login.imports].filter(file => !initial.has(file));
    return [{
      tag: 'meta',
      attrs: { name: 'login-modules', content: paths.map(file => '/' + file).join(' ') },
      injectTo: 'head-prepend',
    }];
  },
});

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
  const proxy: Record<string, ProxyOptions> = {
    '/hubs': { ws: true, target: raw.VITE_DEV_PROXY_TARGET || 'https://estehlaky.runasp.net', changeOrigin: true, secure: true },
    '/api': {
      target:
        raw.VITE_DEV_PROXY_TARGET || 'https://estehlaky.runasp.net',
      changeOrigin: true,
      secure: true,
      configure(proxy) {
        // Vite otherwise keeps an upstream read alive when a browser leaves mid-query.
        // Only forward aborts for reads. A write may already have committed.
        proxy.on('proxyReq', (upstream, req, res) => {
          const path = req.url?.split('?')[0];
          const read = req.method === 'GET' || req.method === 'HEAD' ||
            (req.method === 'POST' && (path === '/api/v1/chat/search' || path === '/api/v1/notifications/scopes'));
          if (!read) return;
          const stop = () => {
            if (!res.writableEnded && !upstream.destroyed) upstream.destroy();
          };
          if (res.destroyed) stop();
          else res.once('close', stop);
        });
      },
    },
  };

  return {
    plugins: [
      react(),
      loginHints(),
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
      rollupOptions: {
        output: {
          // Keep the shared React runtime cacheable across feature releases.
          manualChunks(id) {
            if (id.includes('commonjsHelpers') || /node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id))
              return 'framework';
            // Share common field controls and the sign-in form in one small preloaded request.
            if (id.endsWith('/src/features/auth/LoginPage.tsx') ||
                id.endsWith('/src/features/auth/SocialSignIn.tsx') ||
                id.endsWith('/src/components/ui/Fields.tsx') ||
                id.includes('/src/auth/social/') ||
                id.includes('/@tanstack/react-query/build/modern/useMutation.') ||
                /lucide-react\/dist\/esm\/icons\/eye(-off)?[.]/.test(id))
              return 'LoginPage';
          },
          onlyExplicitManualChunks: true,
        },
      },
      outDir:
        mode === 'production' ? 'dist' : `dist-${mode}`,
      sourcemap: env.appEnv === 'production' ? false : true,
    },
  };
});
