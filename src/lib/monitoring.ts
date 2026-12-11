import * as Sentry from '@sentry/react';

/** Frontend error monitoring; active only when VITE_SENTRY_DSN is set at build time. */
export const monitoringEnabled = !!import.meta.env.VITE_SENTRY_DSN;

export function initMonitoring() {
  if (!monitoringEnabled) return;
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.MODE,
    tracesSampleRate: 0,
  });
}

export function reportError(error: unknown, context?: Record<string, unknown>) {
  if (monitoringEnabled) Sentry.captureException(error, { extra: context });
}
