import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Check, Compass, Lock, RotateCcw, ClipboardList, ScanLine, Waves, Save, FileCheck2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { FootprintResult, getScoreTier } from '@/lib/carbonData';
import { useSettings } from '@/contexts/SettingsContext';
import {
  STAGES, StageId, JourneyProgress, Tier, TIER_LABEL, canUseStage, primarySection, nextStage, completedCount,
} from '@/lib/journey';
import ImpactScene from './ImpactScene';
import '@/components/journey/journey.css';

const fmtNum = (n: number, d = 0) => n.toLocaleString(undefined, { maximumFractionDigits: d });

const STAGE_ICONS: Record<StageId, typeof ScanLine> = {
  plan: ClipboardList, measure: ScanLine, improve: Waves, save: Save, certify: FileCheck2,
};

interface Props {
  onNavigate: (section: string) => void;
  hasCalculated: boolean;
  result: FootprintResult;
  progress: JourneyProgress;
  onNewEvent: () => void;
}

/** Signed-in home: where you are in the journey, and the one thing to do next. */
export default function JourneyWelcome({ onNavigate, hasCalculated, result, progress, onNewEvent }: Props) {
  const { user, organization, subscription, subscriptionTier } = useAuth();
  const tier = subscriptionTier as Tier;
  const { convertValue, getUnit, maskValue } = useSettings();
  const plan = subscription?.planName || TIER_LABEL[tier];
  const done = completedCount(progress);
  const next = nextStage(progress, tier);
  const NextIcon = next ? STAGE_ICONS[next.id] : Check;
  const nextLocked = next ? !canUseStage(next, tier) : false;
  const started = done > 0 || hasCalculated;

  return (
    <section className="eco-workspace" aria-labelledby="workspace-title">
      <div className="eco-workspace-inner">
        <div className="eco-workspace-heading">
          <div>
            <div className="experience-kicker"><span /> YOUR IMPACT STUDIO</div>
            <p>{organization?.name || 'Your personal workspace'}<span>/</span>{plan}</p>
          </div>
          <Link to="/pricing">Explore your plan <ArrowUpRight size={15} /></Link>
        </div>

        <div className="eco-workspace-welcome">
          <div>
            <p>Welcome{user?.firstName ? `, ${user.firstName}` : ' to your workspace'}.</p>
            <h1 id="workspace-title">{started ? <>Pick up where<br /><em>you left off.</em></> : <>Your first event,<br /><em>five clear steps.</em></>}</h1>
          </div>
          <p>Plan, measure, improve, save and certify.<br className="hidden md:block" /> We'll guide you through each step.</p>
        </div>

        {hasCalculated && (
          <div className="eco-journey-results" aria-label="Your calculated event footprint">
            <div><Check size={15} /><span>Your footprint,<br /><strong>in focus.</strong></span></div>
            {[
              [maskValue(fmtNum(convertValue(result.carbonKg, 'weight'), 1)), `${getUnit('weight')} CO₂e`],
              [maskValue(fmtNum(convertValue(result.waterLiters, 'volume'))), `${getUnit('volume')} water`],
              [maskValue(fmtNum(convertValue(result.wasteKg, 'weight'), 1)), `${getUnit('weight')} waste`],
              [maskValue(String(result.greenScore)), `Green score · ${getScoreTier(result.greenScore).name}`],
            ].map(([value, label]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}
          </div>
        )}

        {/* The five steps, with status */}
        <ol className="jr-track" aria-label={`Your event journey: ${done} of ${STAGES.length} steps done`}>
          {STAGES.map((stage) => {
            const Icon = STAGE_ICONS[stage.id];
            const locked = !canUseStage(stage, tier);
            const isNext = next?.id === stage.id;
            const status = progress[stage.id] ? 'done' : locked ? 'locked' : isNext ? 'next' : 'todo';
            return (
              <li key={stage.id} className={`jr-track-step is-${status}`}>
                <button type="button" onClick={() => onNavigate(primarySection(stage, tier))} aria-current={isNext ? 'step' : undefined}>
                  <span className="jr-track-num" aria-hidden="true">
                    {status === 'done' ? <Check size={14} /> : status === 'locked' ? <Lock size={12} /> : `0${stage.number}`}
                  </span>
                  <Icon size={18} aria-hidden="true" />
                  <strong>{stage.label}</strong>
                  <small>
                    {status === 'done' ? 'Done' : status === 'locked' ? TIER_LABEL[stage.requiredTier] : isNext ? 'Up next' : stage.optional ? 'Optional' : 'To do'}
                  </small>
                </button>
              </li>
            );
          })}
        </ol>

        {/* The one thing to do next */}
        <div className="eco-journey-panel" role="region" aria-label="Your next step">
          <div className="eco-journey-panel-copy" key={next?.id || 'done'}>
            {next ? (
              <>
                <div className="experience-kicker"><NextIcon size={14} /> {done ? 'CONTINUE' : 'START HERE'} / STEP {next.number} OF {STAGES.length}</div>
                <h2>{next.title}</h2>
                <p>{next.description}</p>
                {nextLocked ? (
                  <Link className="experience-button" to="/pricing">Unlock with {TIER_LABEL[next.requiredTier]}<ArrowRight size={17} /></Link>
                ) : (
                  <button className="experience-button" data-tour={next.id === 'measure' || next.id === 'plan' ? 'hero-cta' : undefined} onClick={() => onNavigate(primarySection(next, tier))}>
                    {next.cta}<ArrowRight size={17} />
                  </button>
                )}
                {next.id === 'plan' && (
                  <button type="button" className="jr-panel-alt" onClick={() => onNavigate('calculator')}>Skip ahead to the calculator</button>
                )}
                {nextLocked && <span className="eco-journey-note">Not included in the {TIER_LABEL[tier]} plan.</span>}
              </>
            ) : (
              <>
                <div className="experience-kicker"><Check size={14} /> JOURNEY COMPLETE</div>
                <h2>Measured, improved and ready to report.</h2>
                <p>Your event is done. Start the next one, or compare it with others in My Events.</p>
                <button className="experience-button" onClick={onNewEvent}>Start a new event<ArrowRight size={17} /></button>
              </>
            )}
          </div>
          <ImpactScene />
          <div className="eco-journey-panel-caption">DESIGNED FOR YOUR EVENT. CONSIDERED FOR OUR PLANET.</div>
        </div>

        <div className="eco-workspace-bottom">
          <span><Compass size={15} /> {done ? `${done} of ${STAGES.length} steps done for this event.` : 'Start with one event. Discover what’s possible.'}</span>
          <span className="jr-bottom-actions">
            {started && <button onClick={onNewEvent}><RotateCcw size={14} /> Start a new event</button>}
            {canUseStage(STAGES[3], tier) && <button onClick={() => onNavigate('myevents')}>Open my events<ArrowUpRight size={15} /></button>}
          </span>
        </div>
      </div>
    </section>
  );
}
