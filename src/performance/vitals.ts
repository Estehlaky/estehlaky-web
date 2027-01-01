import { onCLS, onINP, onLCP, type Metric } from 'web-vitals';
import { env } from '@/config/env';
import { pageGroup } from './pageGroup';

export function observe(initialPath: string) {
  const page = pageGroup(initialPath);
  const language = document.documentElement.lang === 'ar' ? 'ar' : 'en';
  const viewport = innerWidth < 600 ? 'Small' : innerWidth < 1024 ? 'Medium' : 'Large';
  function report({ name, value }: Metric) {
    if (!Number.isFinite(value) || !navigator.onLine) return;
    // No auth, cookies, URL, element details, retry, offline queue or change to connection state.
    void fetch(env.apiBaseUrl + '/api/v1/performance/vitals', {
      method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer',
      redirect: 'error', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ metric: name, value, page, language, viewport }),
    }).catch(() => {});
  }
  onCLS(report);
  onLCP(report);
  onINP(report);
}
