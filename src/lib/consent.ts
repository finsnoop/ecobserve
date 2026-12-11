/**
 * Cookie / tracking consent (POPIA and GDPR).
 * "necessary": only what the service needs to work (session cookie, security logging).
 * "analytics": also device fingerprinting and product analytics events.
 */
export type ConsentChoice = 'necessary' | 'analytics';

const KEY = 'ecobserve-consent-v1';
const listeners = new Set<(c: ConsentChoice | null) => void>();

export function getConsent(): ConsentChoice | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'necessary' || v === 'analytics' ? v : null;
  } catch {
    return null;
  }
}

export function setConsent(choice: ConsentChoice): void {
  try { localStorage.setItem(KEY, choice); } catch { /* storage unavailable: choice lasts this page view */ }
  listeners.forEach((fn) => fn(choice));
}

export function hasAnalyticsConsent(): boolean {
  return getConsent() === 'analytics';
}

export function onConsentChange(fn: (c: ConsentChoice | null) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
