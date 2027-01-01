import { Component, type ReactNode } from 'react';
import { reportFailure } from '@/performance/failures';

// This fallback must work if a router, translation or session provider itself fails.
export class AppBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    reportFailure('Render', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const ar = document.documentElement.lang === 'ar';
    return (
      <main className="connection-recovery" role="alert">
        <div className="panel stack-lg">
          <h2>{ar ? 'تعذّر فتح التطبيق.' : 'We couldn’t open the app.'}</h2>
          <button className="btn btn-primary" onClick={() => location.reload()}>
            {ar ? 'إعادة التحميل' : 'Reload'}
          </button>
        </div>
      </main>
    );
  }
}
