/**
 * The guided workspace journey: one place that defines the steps a user goes through,
 * which workspace sections belong to each step, and which plan unlocks it.
 */
import { useCallback, useEffect, useState } from 'react';
import type { EventInputs } from './carbonData';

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
    description: 'A short guided assessment of your event profile, travel, venue, catering and format gives you an early estimate before the details are final.',
    cta: 'Start the assessment', sections: ['preassessment'], requiredTier: 'planner', optional: true,
  },
  {
    id: 'measure', number: 2, label: 'Measure', title: 'Measure your footprint',
    description: 'Enter your venue, catering, travel and materials to calculate carbon, water and waste, plus your green score.',
    cta: 'Open the calculator', sections: ['calculator'], requiredTier: 'explorer',
  },
  {
    id: 'improve', number: 3, label: 'Improve', title: 'Find the biggest levers',
    description: 'See which changes would cut your footprint the most, and what they would cost or save.',
    cta: 'See recommendations', sections: ['recommendations', 'alternatives', 'costsavings'], requiredTier: 'explorer',
  },
  {
    id: 'save', number: 4, label: 'Save', title: 'Save and track your event',
    description: 'Save the event to your workspace so you can revisit it, compare it with others and issue a certificate.',
    cta: 'Save this event', sections: ['save', 'myevents', 'dashboard'], requiredTier: 'planner',
  },
  {
    id: 'certify', number: 5, label: 'Certify', title: 'Share your green score',
    description: 'Download a Green Score Certificate. Saved events get a certificate number anyone can verify online.',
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
export function primarySection(stage: Stage, tier: Tier): string {
  if (stage.id === 'improve') return TIER_LEVEL[tier] >= TIER_LEVEL.planner ? 'alternatives' : 'recommendations';
  return stage.sections[0];
}

export interface JourneyProgress {
  plan: boolean; measure: boolean; improve: boolean; save: boolean; certify: boolean;
  savedEventId?: string;
  savedEventName?: string;
  /** Calculator inputs for the event in progress, so a reload doesn't lose them. */
  inputs?: EventInputs;
}

const EMPTY: JourneyProgress = { plan: false, measure: false, improve: false, save: false, certify: false };

/** First stage that is not done and that this plan can use (optional stages are skipped once measuring has started). */
export function nextStage(progress: JourneyProgress, tier: Tier, after?: StageId): Stage | undefined {
  const startIdx = after ? STAGES.findIndex((s) => s.id === after) + 1 : 0;
  return STAGES.slice(startIdx).find((s) => !progress[s.id] && !(s.optional && progress.measure));
}

export function completedCount(progress: JourneyProgress): number {
  return STAGES.filter((s) => progress[s.id]).length;
}

/** Journey progress for the current user, remembered in this browser. */
export function useJourneyProgress(userId: string | undefined) {
  const key = `ecobserve:journey:${userId || 'guest'}`;
  const read = (): JourneyProgress => {
    try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(key) || '{}') }; } catch { return { ...EMPTY }; }
  };
  const [progress, setProgress] = useState<JourneyProgress>(read);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setProgress(read()); }, [key]);

  const update = useCallback((patch: Partial<JourneyProgress>) => {
    setProgress((prev) => {
      const next = { ...prev, ...patch };
      try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* storage unavailable */ }
      return next;
    });
  }, [key]);

  const complete = useCallback((id: StageId) => update({ [id]: true } as Partial<JourneyProgress>), [update]);

  const reset = useCallback(() => {
    try { localStorage.removeItem(key); } catch { /* storage unavailable */ }
    setProgress({ ...EMPTY });
  }, [key]);

  return { progress, complete, update, reset };
}
