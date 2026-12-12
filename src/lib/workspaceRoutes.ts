/**
 * URL for each workspace section, so every sidebar entry has its own address
 * (back/forward, refresh and bookmarks work). One place: App routes, the sidebar and
 * AppLayout all read this map.
 */
export const SECTION_PATH = {
  hero: '/',
  myevents: '/events',
  calculator: '/calculator',
  preassessment: '/plan',
  dashboard: '/results',
  alternatives: '/reduction-options',
  costsavings: '/costs',
  save: '/save',
  score: '/certificates',
} as const;

export type WorkspaceSection = keyof typeof SECTION_PATH;

/** Section ids from older links (e.g. `/#recommendations`) that now live elsewhere. */
const ALIAS: Record<string, WorkspaceSection> = { recommendations: 'alternatives', portfolio: 'myevents', features: 'hero' };

/** Workspace paths other than `/` (for the router). */
export const WORKSPACE_PATHS = Object.values(SECTION_PATH).filter((p) => p !== '/');

export function resolveSection(id: string): WorkspaceSection | undefined {
  if (id in SECTION_PATH) return id as WorkspaceSection;
  return ALIAS[id];
}

export function pathForSection(id: string): string {
  const s = resolveSection(id);
  return s ? SECTION_PATH[s] : '/';
}

export function sectionForPath(pathname: string): WorkspaceSection {
  const p = pathname.replace(/\/+$/, '') || '/';
  const hit = (Object.entries(SECTION_PATH) as [WorkspaceSection, string][]).find(([, path]) => path === p);
  return hit ? hit[0] : 'hero';
}
