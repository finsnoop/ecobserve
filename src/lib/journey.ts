/**
 * The guided workspace journey: one place that defines the steps a user goes through,
 * which workspace sections belong to each step, and which plan unlocks it.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { V2Inputs } from '@shared/footprint-v2';
import { workspaceApi } from '@/services/api';

export type Tier = 'explorer' | 'planner' | 'impact' | 'enterprise';
export type StageId = 'plan' | 'measure' | 'improve' | 'save' | 'certify';

export interface Stage {
  id: StageId;
  number: number;
  label: string;
  title: string;
  description: string;
  cta: string;
  /** Workspace sections (AppLayout panel ids) that belong to this stage. */
  sections: string[];
  requiredTier: Tier;
  optional?: boolean;
}

export const STAGES: Stage[] = [
  {
    id: 'plan', number: 1, label: 'Plan', title: 'Set up your event',
    description: 'Create the event in your workspace, then build its estimate and plan with the detailed calculator. Everything is saved as you go.',
    cta: 'Set up an event', sections: ['preassessment'], requiredTier: 'planner', optional: true,
  },
  {
    id: 'measure', number: 2, label: 'Measure', title: 'Measure your footprint',
    description: 'Enter your venue energy, travel, accommodation, catering, materials and waste. Every figure uses published emission factors, shown with its source.',
    cta: 'Open the calculator', sections: ['calculator'], requiredTier: 'explorer',
  },
  {
    id: 'improve', number: 3, label: 'Improve', title: 'Find the biggest levers',
    description: 'See which changes would cut your footprint the most, calculated from your own figures, and what they are worth at your carbon price.',
    cta: 'See recommendations', sections: ['alternatives', 'costsavings', 'dashboard'], requiredTier: 'explorer',
  },
  {
    id: 'save', number: 4, label: 'Save', title: 'Save and track your event',
    description: 'Save the event to your workspace so you can revisit it, compare it with others and issue a certificate.',
    cta: 'Save this event', sections: ['save', 'myevents'], requiredTier: 'planner',
  },
  {
    id: 'certify', number: 5, label: 'Certify', title: 'Certify the measured footprint',
    description: 'After the event, record actuals (Measure) and issue a footprint certificate with a number anyone can verify online.',
    cta: 'Create your certificate', sections: ['score'], requiredTier: 'planner',
  },
];

export const TIER_LABEL: Record<Tier, string> = { explorer: 'Explorer', planner: 'Planner', impact: 'Impact Leader', enterprise: 'Enterprise' };
const TIER_LEVEL: Record<Tier, number> = { explorer: 0, planner: 1, impact: 2, enterprise: 3 };

export const canUseStage = (stage: Stage, tier: Tier) => TIER_LEVEL[tier] >= TIER_LEVEL[stage.requiredTier];

export function stageForSection(section: string): Stage | undefined {
  return STAGES.find((s) => s.sections.includes(section));
}

/** Where the stage's main button should take this user. */
export function primarySection(stage: Stage): string {
  return stage.sections[0];
}

export interface JourneyProgress {
  plan: boolean; measure: boolean; improve: boolean; save: boolean; certify: boolean;
  savedEventId?: string;
  savedEventName?: string;
}

/** Everything in progress in the workspace. Saved on the server, per user and organisation. */
export interface WorkspaceState {
  progress: JourneyProgress;
  inputs?: V2Inputs;
  costs?: { currency?: string; electricityTariffPerKwh?: number; carbonPricePerTonne?: number };
  format?: { remoteSharePct?: number; hoursPerDay?: number };
}

export type WorkspacePatch = Omit<Partial<WorkspaceState>, 'progress'> & { progress?: Partial<JourneyProgress> };

const EMPTY: JourneyProgress = { plan: false, measure: false, improve: false, save: false, certify: false };

/** First stage that is not done and that this plan can use (optional stages are skipped once measuring has started). */
export function nextStage(progress: JourneyProgress, tier: Tier, after?: StageId): Stage | undefined {
  const startIdx = after ? STAGES.findIndex((s) => s.id === after) + 1 : 0;
  return STAGES.slice(startIdx).find((s) => !progress[s.id] && !(s.optional && progress.measure));
}

export function completedCount(progress: JourneyProgress): number {
  return STAGES.filter((s) => progress[s.id]).length;
}

/**
 * The workspace in progress. Signed-in users: loaded from and saved to the server
 * (/api/workspace), so it follows them across devices. Signed-out visitors: kept in memory only.
 */
export function useWorkspace(signedIn: boolean, scopeKey: string | undefined) {
  const [state, setState] = useState<WorkspaceState>({ progress: { ...EMPTY } });
  const [loaded, setLoaded] = useState(!signedIn);
  const [saveError, setSaveError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const latest = useRef(state);
  latest.current = state;

  useEffect(() => {
    let cancelled = false;
    setState({ progress: { ...EMPTY } });
    if (!signedIn) { setLoaded(true); return; }
    setLoaded(false);
    workspaceApi.get().then((r) => {
      if (cancelled) return;
      const s = r.data?.state || {};
      setState({ ...s, progress: { ...EMPTY, ...(s.progress || {}) } });
      setLoaded(true);
    });
    return () => { cancelled = true; };
  }, [signedIn, scopeKey]);

  const persist = useCallback((next: WorkspaceState) => {
    if (!signedIn) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const r = await workspaceApi.put(next);
      setSaveError(r.error ? `Your work could not be saved: ${r.error}` : null);
    }, 800);
  }, [signedIn]);

  // Flush a pending save when the page is closed.
  useEffect(() => {
    const flush = () => { if (timer.current && signedIn) { clearTimeout(timer.current); void workspaceApi.put(latest.current); } };
    window.addEventListener('beforeunload', flush);
    return () => window.removeEventListener('beforeunload', flush);
  }, [signedIn]);

  const update = useCallback((patch: WorkspacePatch) => {
    setState((prev) => {
      const next = { ...prev, ...patch, progress: { ...prev.progress, ...(patch.progress || {}) } };
      persist(next);
      return next;
    });
  }, [persist]);

  const complete = useCallback((id: StageId) => update({ progress: { [id]: true } }), [update]);

  const reset = useCallback(() => {
    clearTimeout(timer.current);
    setState({ progress: { ...EMPTY } });
    if (signedIn) void workspaceApi.clear();
  }, [signedIn]);

  return { state, progress: state.progress, loaded, saveError, update, complete, reset };
}
