import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Lock, SkipForward } from 'lucide-react';
import {
  STAGES, Stage, Tier, JourneyProgress, TIER_LABEL,
  canUseStage, stageForSection, primarySection, nextStage, completedCount,
} from '@/lib/journey';
import './journey.css';

interface NavProps {
  activeSection: string;
  progress: JourneyProgress;
  tier: Tier;
  onNavigate: (section: string) => void;
}

type Status = 'done' | 'current' | 'todo' | 'locked';

function statusOf(stage: Stage, current: Stage | undefined, progress: JourneyProgress, tier: Tier): Status {
  if (!canUseStage(stage, tier)) return 'locked';
  if (current?.id === stage.id) return 'current';
  return progress[stage.id] ? 'done' : 'todo';
}

/** Step bar shown above every workspace tool. */
export const JourneyBar: React.FC<NavProps> = ({ activeSection, progress, tier, onNavigate }) => {
  const current = stageForSection(activeSection);
  const done = completedCount(progress);
  return (
    <nav className="jr-bar" aria-label="Your event journey">
      <div className="jr-bar-inner">
        <button type="button" className="jr-home" onClick={() => onNavigate('hero')}>
          <ArrowLeft size={15} aria-hidden="true" /> Studio
        </button>
        <ol className="jr-steps">
          {STAGES.map((stage) => {
            const status = statusOf(stage, current, progress, tier);
            return (
              <li key={stage.id} className={`jr-step is-${status}${progress[stage.id] ? ' is-complete' : ''}`}>
                <button
                  type="button"
                  onClick={() => onNavigate(primarySection(stage, tier))}
                  aria-current={status === 'current' ? 'step' : undefined}
                  title={status === 'locked' ? `${stage.label}: available on ${TIER_LABEL[stage.requiredTier]}` : stage.title}
                >
                  <span className="jr-dot" aria-hidden="true">
                    {status === 'locked' ? <Lock size={11} /> : progress[stage.id] ? <Check size={12} /> : stage.number}
                  </span>
                  <span className="jr-label">{stage.label}{stage.optional && <em> · optional</em>}</span>
                  <span className="jr-sr">
                    {status === 'locked' ? `, requires ${TIER_LABEL[stage.requiredTier]}` : progress[stage.id] ? ', completed' : ''}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <span className="jr-count" aria-live="polite">{done} of {STAGES.length} done</span>
      </div>
    </nav>
  );
};

/** "What's next" prompt shown below every workspace tool, so there are no dead ends. */
export const NextStep: React.FC<NavProps & { onSkip?: (stageId: Stage['id']) => void }> = ({ activeSection, progress, tier, onNavigate, onSkip }) => {
  const current = stageForSection(activeSection);
  if (!current) return null;
  const next = nextStage(progress, tier, current.id) ?? STAGES.slice(STAGES.indexOf(current) + 1)[0];

  if (!next) {
    return (
      <aside className="jr-next is-finished" aria-label="Journey complete">
        <div>
          <span className="jr-kicker"><Check size={14} aria-hidden="true" /> Journey complete</span>
          <h3>Your event is measured, improved and ready to report.</h3>
          <p>Start your next event from the studio, or compare this one with others in My Events.</p>
        </div>
        <div className="jr-next-actions">
          <button type="button" className="jr-btn" onClick={() => onNavigate('hero')}>Back to studio <ArrowRight size={16} aria-hidden="true" /></button>
        </div>
      </aside>
    );
  }

  const locked = !canUseStage(next, tier);
  return (
    <aside className="jr-next" aria-label="Next step">
      <div>
        <span className="jr-kicker">
          {progress[current.id] ? <><Check size={14} aria-hidden="true" /> {current.label} done</> : <>Step {current.number} of {STAGES.length}</>}
          <span aria-hidden="true">·</span> Next: step {next.number}
        </span>
        <h3>{next.title}</h3>
        <p>{next.description}</p>
      </div>
      <div className="jr-next-actions">
        {locked ? (
          <>
            <Link to="/pricing" className="jr-btn">Unlock with {TIER_LABEL[next.requiredTier]} <ArrowRight size={16} aria-hidden="true" /></Link>
            <span className="jr-hint"><Lock size={13} aria-hidden="true" /> Not included in your current plan</span>
          </>
        ) : (
          <button type="button" className="jr-btn" onClick={() => onNavigate(primarySection(next, tier))}>
            {next.cta} <ArrowRight size={16} aria-hidden="true" />
          </button>
        )}
        {current.optional && !progress[current.id] && onSkip && (
          <button type="button" className="jr-skip" onClick={() => onSkip(current.id)}>
            <SkipForward size={14} aria-hidden="true" /> Skip this step
          </button>
        )}
      </div>
    </aside>
  );
};
