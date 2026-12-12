// API Client for EcobServe Backend
import { getDeviceFingerprint } from '@/lib/fingerprint';
import { hasAnalyticsConsent, onConsentChange } from '@/lib/consent';

// Use relative path for production (nginx will proxy), absolute for local dev
const API_URL = import.meta.env.VITE_API_URL || '/api';
/** API base for any direct fetch() in the app (e.g. https://api.example.com/api or /api). */
export const API_BASE = API_URL;

interface ApiResponse<T> {
  data?: T;
  error?: string;
  /** Machine-readable reason, e.g. 'upgrade_required' when the plan does not include the feature. */
  code?: string;
}

let accessToken: string | null = null;
let organizationId: string | null = null;
let deviceFingerprint: string | null = null;

// Device fingerprinting runs only with analytics consent (POPIA/GDPR).
function initFingerprintIfConsented() {
  if (!hasAnalyticsConsent() || deviceFingerprint) return;
  getDeviceFingerprint().then(fp => {
    deviceFingerprint = fp;
  }).catch(err => {
    console.error('Failed to initialize device fingerprint:', err);
  });
}
initFingerprintIfConsented();
onConsentChange((c) => {
  if (c === 'analytics') initFingerprintIfConsented();
  else deviceFingerprint = null;
});

// Token management
// The access token lives in memory only, never in localStorage, so injected scripts or
// browser extensions cannot read it from storage. The session survives a page reload
// through the httpOnly refresh-token cookie (see restoreSession).
const SESSION_HINT = 'ecobserve:has-session'; // a flag only; never a token

export function setAccessToken(token: string | null) {
  accessToken = token;
  try {
    localStorage.removeItem('accessToken');
    if (token) localStorage.setItem(SESSION_HINT, '1');
    else localStorage.removeItem(SESSION_HINT);
  } catch { /* storage unavailable */ }
}

function hasSessionHint(): boolean {
  try { return localStorage.getItem(SESSION_HINT) === '1'; } catch { return true; }
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function setOrganizationId(orgId: string | null) {
  organizationId = orgId;
  if (orgId) {
    localStorage.setItem('organizationId', orgId);
  } else {
    localStorage.removeItem('organizationId');
  }
}

export function getOrganizationId(): string | null {
  if (!organizationId) {
    organizationId = localStorage.getItem('organizationId');
  }
  return organizationId;
}

// Base fetch with auth
async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {},
  retryCount = 0
): Promise<ApiResponse<T>> {
  const token = getAccessToken();
  const orgId = getOrganizationId();

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }
  if (orgId) {
    (headers as Record<string, string>)['X-Organization-Id'] = orgId;
  }
  if (deviceFingerprint) {
    (headers as Record<string, string>)['X-Device-Fingerprint'] = deviceFingerprint;
  }

  try {
    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers,
      credentials: 'include',
    });

    const data = await response.json();

    if (!response.ok) {
      // Handle token refresh - but only retry once to prevent infinite loop
      if (response.status === 401 && token && retryCount === 0) {
        const refreshed = await refreshToken();
        if (refreshed) {
          return apiFetch<T>(endpoint, options, retryCount + 1);
        }
        clearAuth();
      }
      // Plan and limit responses carry a readable message ("…included in the Planner plan. Upgrade…").
      return { error: (response.status === 403 && data.message) || data.error || 'Request failed', code: data.code };
    }

    return { data };
  } catch (error) {
    console.error('API Error:', error);
    return { error: 'Network error. Please check your connection.' };
  }
}

// Auth API
export const authApi = {
  async register(email: string, password: string, firstName?: string, lastName?: string, organizationName?: string) {
    const result = await apiFetch<any>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, firstName, lastName, organizationName }),
    });
    if (result.data) {
      setAccessToken(result.data.accessToken);
      if (result.data.organization) {
        setOrganizationId(result.data.organization.id);
      }
    }
    return result;
  },

  async login(email: string, password: string) {
    const result = await apiFetch<any>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (result.data) {
      setAccessToken(result.data.accessToken);
      if (result.data.organization) {
        setOrganizationId(result.data.organization.id);
      }
    }
    return result;
  },

  async logout() {
    const result = await apiFetch('/auth/logout', { method: 'POST' });
    clearAuth();
    return result;
  },

  async me() {
    return apiFetch<any>('/auth/me');
  },

  ssoStart(email: string) {
    return apiFetch<{ url: string }>('/auth/sso/start', { method: 'POST', body: JSON.stringify({ email }) });
  },
};

// Single-flight: refresh tokens rotate on use, so concurrent refreshes would race.
let refreshInFlight: Promise<boolean> | null = null;

async function refreshToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const response = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (response.ok) {
        const data = await response.json();
        setAccessToken(data.accessToken);
        return true;
      }
    } catch (error) {
      console.error('Token refresh failed:', error);
    }
    return false;
  })();
  try {
    return await refreshInFlight;
  } finally {
    refreshInFlight = null;
  }
}

/**
 * Obtain an access token from the refresh cookie. On page load this only runs when the user has
 * signed in on this browser before (avoids a pointless 401 for anonymous visitors); the OAuth/SSO
 * callback passes force = true.
 */
export async function restoreSession(force = false): Promise<boolean> {
  if (getAccessToken()) return true;
  if (!force && !hasSessionHint()) return false;
  const ok = await refreshToken();
  if (!ok) { try { localStorage.removeItem(SESSION_HINT); } catch { /* ignore */ } }
  return ok;
}

function clearAuth() {
  setAccessToken(null);
  setOrganizationId(null);
}

// Events API
export const eventsApi = {
  getAll: (filters?: { status?: string; limit?: number }) => 
    apiFetch<{ events: any[] }>(`/events?${new URLSearchParams(filters as any)}`),
  
  getById: (id: string) => apiFetch<{ event: any }>(`/events/${id}`),
  
  create: (data: any) => apiFetch<{ event: any }>('/events', { method: 'POST', body: JSON.stringify(data) }),
  
  update: (id: string, data: any) => apiFetch<{ event: any }>(`/events/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  
  delete: (id: string) => apiFetch(`/events/${id}`, { method: 'DELETE' }),
};

// Workspace in progress, saved on the server per user and organisation
export const workspaceApi = {
  get: () => apiFetch<{ state: any; updatedAt: string | null }>('/workspace'),
  put: (state: unknown) => apiFetch<{ state: any; updatedAt: string }>('/workspace', { method: 'PUT', body: JSON.stringify({ state }) }),
  clear: () => apiFetch<{ success: boolean }>('/workspace', { method: 'DELETE' }),
};

// Certificates API (Planner and above)
export const certificatesApi = {
  /** Issue a verifiable certificate for a saved event. Figures are recalculated on the server. */
  issue: (eventId: string) =>
    apiFetch<{ success: boolean; data: { certificate: { certificateNumber: string; verifyUrl: string; score: number } } }>(
      '/planner/certificate', { method: 'POST', body: JSON.stringify({ eventId }) }
    ),

  /** Download the latest certificate PDF for an event. Returns null if unavailable. */
  async downloadPdf(eventId: string): Promise<Blob | null> {
    const headers: Record<string, string> = {};
    const token = getAccessToken();
    const orgId = getOrganizationId();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (orgId) headers['X-Organization-Id'] = orgId;
    try {
      const res = await fetch(`${API_URL}/planner/certificate/${encodeURIComponent(eventId)}/pdf`, { headers, credentials: 'include' });
      return res.ok ? await res.blob() : null;
    } catch {
      return null;
    }
  },
};

// Costs API
export const costsApi = {
  calculate: (data: any) => apiFetch<{ results: any }>('/costs/calculate', { method: 'POST', body: JSON.stringify(data) }),
  
  save: (eventId: string, data: any) => apiFetch<{ results: any }>(`/costs/${eventId}`, { method: 'POST', body: JSON.stringify(data) }),
  
  get: (eventId: string) => apiFetch<{ costData: any }>(`/costs/${eventId}`),
  
  getSummary: () => apiFetch<{ summary: any }>('/costs/summary'),
};

// Incentives API
export const incentivesApi = {
  getAll: (region?: string) => apiFetch<{ incentives: any[] }>(`/incentives${region ? `?region=${region}` : ''}`),
  
  getByRegion: (region: string) => apiFetch<{ incentives: any[] }>(`/incentives/region/${region}`),
  
  getForEvent: (eventId: string) => apiFetch<{ incentives: any[] }>(`/incentives/event/${eventId}`),
  
  calculate: (eventId: string, region: string, totalCosts: number) => 
    apiFetch<{ incentives: any[] }>(`/incentives/event/${eventId}/calculate`, {
      method: 'POST', body: JSON.stringify({ region, totalCosts }),
    }),
};

// Organizations API
export const organizationsApi = {
  getMine: () => apiFetch<{ organizations: any[] }>('/organizations/mine'),

  getCurrent: () => apiFetch<{ organization: any }>('/organizations/current'),

  create: (data: { name: string; slug?: string }) =>
    apiFetch<{ organization: any }>('/organizations', { method: 'POST', body: JSON.stringify(data) }),

  update: (data: any) => apiFetch<{ organization: any }>('/organizations/current', { method: 'PUT', body: JSON.stringify(data) }),

  getMembers: () => apiFetch<{ members: any[] }>('/organizations/members'),
};

// Tour API
export interface TourPreferences {
  id: string;
  userId: string;
  hasCompletedTour: boolean;
  completedAt: string | null;
  tourEnabled: boolean;
  showTourOnNewFeatures: boolean;
  completedSteps: string[];
  lastSeenStep: string | null;
  timesStarted: number;
  timesCompleted: number;
  timesSkipped: number;
  totalTimeSeconds: number;
  createdAt: string;
  updatedAt: string;
}

export const tourApi = {
  getPreferences: () => apiFetch<{ preferences: TourPreferences }>('/tour/preferences'),

  updatePreferences: (data: Partial<TourPreferences>) =>
    apiFetch<{ preferences: TourPreferences }>('/tour/preferences', {
      method: 'PUT',
      body: JSON.stringify(data)
    }),

  startTour: () => apiFetch<{ preferences: TourPreferences }>('/tour/start', { method: 'POST' }),

  completeTour: (timeSpent?: number) =>
    apiFetch<{ preferences: TourPreferences }>('/tour/complete', {
      method: 'POST',
      body: JSON.stringify({ timeSpent })
    }),

  skipTour: (lastSeenStep?: string) =>
    apiFetch<{ preferences: TourPreferences }>('/tour/skip', {
      method: 'POST',
      body: JSON.stringify({ lastSeenStep })
    }),
};

// Settings API
export type ThemeType = 'light' | 'dark' | 'emerald' | 'blue' | 'violet' | 'rose' | 'amber' | 'slate' | 'zinc';

export interface UserSettings {
  id?: string;
  userId?: string;
  metricSystem: 'metric' | 'imperial' | 'uk';
  currencyCode: string;
  hideValues: boolean;
  theme: ThemeType;
  exchangeRate: number;
  exchangeRateUpdatedAt?: string | null;
}

export interface Currency {
  code: string;
  name: string;
  symbol: string;
  decimalPlaces: number;
}

export const settingsApi = {
  getSettings: () => apiFetch<UserSettings>('/settings'),

  updateSettings: (data: Partial<Pick<UserSettings, 'metricSystem' | 'currencyCode' | 'hideValues' | 'theme'>>) =>
    apiFetch<UserSettings>('/settings', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  getCurrencies: () => apiFetch<Currency[]>('/settings/currencies'),

  getExchangeRate: (currency: string) =>
    apiFetch<{ currency: string; rate: number; base: string }>(`/settings/exchange-rate/${currency}`),
};

export function isAuthenticated(): boolean {
  return !!getAccessToken();
}

// Generic API helper
export const api = {
  get: <T = any>(endpoint: string) => apiFetch<T>(endpoint),
  post: <T = any>(endpoint: string, data?: any) => apiFetch<T>(endpoint, {
    method: 'POST',
    body: data ? JSON.stringify(data) : undefined,
  }),
  put: <T = any>(endpoint: string, data?: any) => apiFetch<T>(endpoint, {
    method: 'PUT',
    body: data ? JSON.stringify(data) : undefined,
  }),
  delete: <T = any>(endpoint: string) => apiFetch<T>(endpoint, {
    method: 'DELETE',
  }),
};

// Privacy & data rights (POPIA / GDPR) and the organisation activity log
export const privacyApi = {
  exportData: () => apiFetch<Record<string, unknown>>('/settings/export'),
  deleteAccount: (password: string) =>
    apiFetch<{ success: boolean }>('/settings/account', {
      method: 'DELETE',
      body: JSON.stringify({ password, confirm: 'DELETE' }),
    }),
  getOrgPrivacy: () => apiFetch<{ benchmarkOptOut: boolean }>('/settings/organization-privacy'),
  setOrgPrivacy: (benchmarkOptOut: boolean) => apiFetch<{ benchmarkOptOut: boolean }>('/settings/organization-privacy', { method: 'PUT', body: JSON.stringify({ benchmarkOptOut }) }),
  getAuditLog: (limit = 100, offset = 0) =>
    apiFetch<{ entries: Array<{ id: string; action: string; resource_type: string; user_email: string | null; ip_address: string | null; created_at: string }> }>(
      `/settings/audit-log?limit=${limit}&offset=${offset}`
    ),
};

/** Clear the in-memory session after the account is deleted. */
export function clearSession() {
  clearAuth();
}

// Detailed measurement (methodology v2)
export const measurementApi = {
  save: (eventId: string, inputs: unknown) =>
    apiFetch<{ id: string; mode: string; results: any }>(`/measurement/events/${encodeURIComponent(eventId)}/footprints`, { method: 'POST', body: JSON.stringify(inputs) }),
  list: (eventId: string) => apiFetch<{ footprints: any[] }>(`/measurement/events/${encodeURIComponent(eventId)}/footprints`),
  get: (footprintId: string) => apiFetch<{ footprint: any }>(`/measurement/footprints/${encodeURIComponent(footprintId)}`),
  compare: (eventId: string) => apiFetch<any>(`/measurement/events/${encodeURIComponent(eventId)}/compare`),
  createSurvey: (eventId: string) => apiFetch<{ token: string; isOpen: boolean }>(`/measurement/events/${encodeURIComponent(eventId)}/survey`, { method: 'POST' }),
  surveySummary: (eventId: string) => apiFetch<any>(`/measurement/events/${encodeURIComponent(eventId)}/survey`),
  setSurveyOpen: (eventId: string, isOpen: boolean) =>
    apiFetch<{ isOpen: boolean }>(`/measurement/events/${encodeURIComponent(eventId)}/survey`, { method: 'PATCH', body: JSON.stringify({ isOpen }) }),
  importSurvey: (eventId: string, csv: string) =>
    apiFetch<{ imported: number }>(`/measurement/events/${encodeURIComponent(eventId)}/survey/import`, { method: 'POST', body: JSON.stringify({ csv }) }),
  importEventbrite: (eventId: string, body: { token: string; eventbriteEventId: string; modeQuestion: string; distanceQuestion: string; nightsQuestion?: string }) =>
    apiFetch<{ attendees: number; imported: number; skipped: number }>(`/measurement/events/${encodeURIComponent(eventId)}/survey/import-eventbrite`, { method: 'POST', body: JSON.stringify(body) }),
  createSupplierRequest: (eventId: string, body: { supplierName: string; supplierType: string; message?: string }) =>
    apiFetch<{ request: any }>(`/measurement/events/${encodeURIComponent(eventId)}/supplier-requests`, { method: 'POST', body: JSON.stringify(body) }),
  listSupplierRequests: (eventId: string) => apiFetch<{ requests: any[] }>(`/measurement/events/${encodeURIComponent(eventId)}/supplier-requests`),
  cancelSupplierRequest: (id: string) => apiFetch<{ success: boolean }>(`/measurement/supplier-requests/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

// Public (no login) forms
export const publicApi = {
  getSurvey: (token: string) => apiFetch<any>(`/public/surveys/${encodeURIComponent(token)}`),
  submitSurvey: (token: string, body: unknown) => apiFetch<{ success: boolean }>(`/public/surveys/${encodeURIComponent(token)}/responses`, { method: 'POST', body: JSON.stringify(body) }),
  getSupplierRequest: (token: string) => apiFetch<any>(`/public/supplier-requests/${encodeURIComponent(token)}`),
  submitContact: (body: unknown) => apiFetch<{ success: boolean }>('/public/contact', { method: 'POST', body: JSON.stringify(body) }),
  submitSupplierRequest: (token: string, body: unknown) => apiFetch<{ success: boolean }>(`/public/supplier-requests/${encodeURIComponent(token)}`, { method: 'POST', body: JSON.stringify(body) }),
};

// Carbon credit contributions (registry-retired only)
export const creditsApi = {
  projects: () => apiFetch<{ success: boolean; data: any[] }>('/planner/carbon-offsets'),
  forEvent: (eventId: string) => apiFetch<{ success: boolean; data: any[] }>(`/planner/carbon-offsets/event/${encodeURIComponent(eventId)}`),
  buy: (eventId: string, offsetId: number, tonsPurchased: number) =>
    apiFetch<{ success: boolean; data: { authorizationUrl: string } }>('/planner/carbon-offsets/purchase', { method: 'POST', body: JSON.stringify({ eventId, offsetId, tonsPurchased }) }),
};

// ISO 20121:2024 management-system records
export const isoApi = {
  list: () => apiFetch<any>('/iso20121'),
  create: (body: any) => apiFetch<any>('/iso20121', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: any) => apiFetch<any>(`/iso20121/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) }),
  remove: (id: string) => apiFetch<any>(`/iso20121/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

// Client workspaces (agencies)
export const clientsApi = {
  list: () => apiFetch<{ clients: any[] }>('/clients'),
  create: (name: string, contactName?: string) => apiFetch<{ client: any }>('/clients', { method: 'POST', body: JSON.stringify({ name, contactName }) }),
  remove: (id: string) => apiFetch<{ success: boolean }>(`/clients/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  assignEvent: (eventId: string, clientId: string | null) => apiFetch<{ success: boolean }>(`/clients/events/${encodeURIComponent(eventId)}`, { method: 'PUT', body: JSON.stringify({ clientId }) }),
  events: (id: string) => apiFetch<{ events: any[] }>(`/clients/${encodeURIComponent(id)}/events`),
  shareLink: (id: string) => apiFetch<{ token: string; expires_at: string }>(`/clients/${encodeURIComponent(id)}/share-link`, { method: 'POST' }),
  revokeLinks: (id: string) => apiFetch<{ success: boolean }>(`/clients/${encodeURIComponent(id)}/share-link`, { method: 'DELETE' }),
  publicView: (token: string) => apiFetch<any>(`/public/clients/${encodeURIComponent(token)}`),
};

// Single sign-on administration (Enterprise)
export const ssoApi = {
  get: () => apiFetch<any>('/settings/sso'),
  save: (body: { issuerUrl: string; clientId: string; clientSecret?: string; enabled: boolean; enforceSso: boolean }) => apiFetch<any>('/settings/sso', { method: 'PUT', body: JSON.stringify(body) }),
  addDomain: (domain: string) => apiFetch<any>('/settings/sso/domains', { method: 'POST', body: JSON.stringify({ domain }) }),
  removeDomain: (id: string) => apiFetch<any>(`/settings/sso/domains/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  verifyDomain: (id: string) => apiFetch<any>(`/settings/sso/domains/${encodeURIComponent(id)}/verify`, { method: 'POST' }),
};

// Enterprise API keys
export const apiKeysApi = {
  list: () => apiFetch<{ keys: any[] }>('/settings/api-keys'),
  create: (name: string, scopes: string[]) => apiFetch<{ key: any; secret: string }>('/settings/api-keys', { method: 'POST', body: JSON.stringify({ name, scopes }) }),
  revoke: (id: string) => apiFetch<{ success: boolean }>(`/settings/api-keys/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

/** Download an authenticated file (CSV/Excel exports) and save it in the browser. */
export async function downloadAuthenticated(endpoint: string, fallbackName: string): Promise<string | null> {
  const doFetch = () => {
    const headers: Record<string, string> = {};
    const token = getAccessToken();
    const orgId = getOrganizationId();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (orgId) headers['X-Organization-Id'] = orgId;
    return fetch(`${API_URL}${endpoint}`, { headers, credentials: 'include' });
  };
  try {
    let res = await doFetch();
    if (res.status === 401 && (await refreshToken())) res = await doFetch();
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return (res.status === 403 && body.message) || body.error || body.message || 'Download failed';
    }
    const blob = await res.blob();
    const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') || '')?.[1] || fallbackName;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    return null;
  } catch {
    return 'Network error. Please check your connection.';
  }
}
