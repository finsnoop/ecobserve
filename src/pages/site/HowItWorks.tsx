import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ClipboardList, ScanLine, Waves, Save, FileCheck2, Check, Calculator, ShieldCheck, Lock, Clock,
} from 'lucide-react';
import { SiteLayout, PageHero, CtaSection } from '@/components/site/SiteChrome';
import { CalculatorMock, RecommendationsMock, CertificateMock } from '@/components/site/Mockups';

const PLAN_STEPS = ['Event profile', 'Attendee travel', 'Venue', 'Catering & materials', 'Format'];

const PlanMock: React.FC = () => (
  <div className="s-card" aria-hidden="true">
    <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 14 }}>Pre-assessment</p>
    <ol className="hw-checklist">
      {PLAN_STEPS.map((s, i) => (
        <li key={s} className={i < 3 ? 'done' : i === 3 ? 'now' : ''}>
          <i>{i < 3 ? <Check size={12} /> : i + 1}</i>{s}
        </li>
      ))}
    </ol>
  </div>
);

const SaveMock: React.FC = () => (
  <div aria-hidden="true">
    <div className="s-card">
      <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>My events</p>
      {[
        ['Annual Partner Summit', 'Oct 2026', '64', 'Silver'],
        ['Product launch', 'Aug 2026', '78', 'Gold'],
        ['Team offsite', 'May 2026', '91', 'Platinum'],
      ].map(([n, d, s, t]) => (
        <div key={n} className="hw-row"><span><b>{n}</b><small>{d}</small></span><em>{s} · {t}</em></div>
      ))}
    </div>
  </div>
);

const steps = [
  {
    id: 'plan', n: '01', icon: ClipboardList, label: 'Plan', optional: true, plan: 'Planner',
    title: 'Set up your event', time: 'Five short steps',
    text: 'A short guided assessment of your event profile, attendee travel, venue, catering and format gives you an early estimate, before anything is booked.',
    points: ['Five short steps with plain-language questions', 'Compare in-person, hybrid and virtual formats', 'Skip it and go straight to the calculator if you prefer'],
    visual: <PlanMock />, tone: 'olive',
  },
  {
    id: 'measure', n: '02', icon: ScanLine, label: 'Measure', plan: 'All plans',
    title: 'Measure your footprint', time: 'Results update as you type',
    text: 'Enter your venue, catering, travel and materials. EcobServe calculates carbon, water and waste, and gives your event a green score against industry benchmarks.',
    points: ['Carbon, water and waste in one view', 'Per-attendee figures for fair comparison', 'A 0–100 green score with a clear tier'],
    visual: <CalculatorMock />, tone: 'teal',
  },
  {
    id: 'improve', n: '03', icon: Waves, label: 'Improve', plan: 'All plans · more on Planner',
    title: 'Find the biggest levers', time: 'Ranked for your event',
    text: 'See which changes cut your footprint the most, ranked for your specific event, with the cost and savings of each one.',
    points: ['Basic recommendations on every plan', 'AI recommendations and cost & savings on Planner', 'Tax incentive estimates for South African events'],
    visual: <RecommendationsMock />, tone: 'mustard',
  },
  {
    id: 'save', n: '04', icon: Save, label: 'Save', plan: 'Planner and above',
    title: 'Save and track your event', time: 'One click',
    text: 'Save the event to your workspace to revisit it, compare it with your other events and follow your progress over time.',
    points: ['Your events in one place', 'Compare scores across events', 'Impact dashboard and benchmarks on Impact Leader'],
    visual: <SaveMock />, tone: 'teal',
  },
  {
    id: 'certify', n: '05', icon: FileCheck2, label: 'Certify', plan: 'Planner and above',
    title: 'Share your green score', time: 'Instant PDF',
    text: 'Download a Green Score Certificate for clients, sponsors and attendees. Saved events get a certificate number anyone can verify online.',
    points: ['Branded A4 PDF certificate', 'Public verification page for each certificate', 'Figures recalculated by EcobServe, never typed in'],
    visual: <CertificateMock />, tone: 'olive',
  },
];

const HowItWorks: React.FC = () => {
  const lineRef = useRef<HTMLOListElement>(null);

  // Fill the timeline line as the reader scrolls through the steps.
  useEffect(() => {
    const el = lineRef.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh * 0.55 - r.top) / r.height));
      el.style.setProperty('--hw-p', p.toFixed(3));
    };
    const onScroll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, []);

  return (
    <SiteLayout>
      <PageHero
        kicker="How it works"
        title={<>From first idea to certified event, <span className="s-serif s-grad">in five steps.</span></>}
        lede="EcobServe guides you through the same simple path for every event. Your workspace shows where you are, what's done and what to do next."
      >
        <ol className="hw-chips" aria-label="The five steps">
          {steps.map(({ id, n, label, icon: Icon }) => (
            <li key={id}><a href={`#${id}`}><span>{n}</span><Icon aria-hidden="true" />{label}</a></li>
          ))}
        </ol>
      </PageHero>

      <section className="s-section" style={{ paddingTop: 24 }}>
        <div className="s-container">
          <ol className="hw-timeline" ref={lineRef}>
            {steps.map((s, i) => {
              const Icon = s.icon;
              return (
                <li key={s.id} id={s.id} className={`hw-step ${i % 2 ? 'rev' : ''}`}>
                  <span className="hw-node" aria-hidden="true"><Icon /></span>
                  <div className="hw-copy" data-reveal>
                    <div className="hw-meta">
                      <span className="s-kicker">Step {s.n} · {s.label}</span>
                      {s.optional && <span className="hw-tag">Optional</span>}
                    </div>
                    <h2 className="s-h2" style={{ marginTop: 14 }}>{s.title}</h2>
                    <p className="s-lede" style={{ marginTop: 14 }}>{s.text}</p>
                    <ul className="s-checks" style={{ margin: '24px 0 20px' }}>
                      {s.points.map((p) => <li key={p}><Check aria-hidden="true" />{p}</li>)}
                    </ul>
                    <div className="hw-facts">
                      <span><Clock aria-hidden="true" />{s.time}</span>
                      <span>{s.plan === 'All plans' ? <Check aria-hidden="true" /> : <Lock aria-hidden="true" />}{s.plan}</span>
                    </div>
                  </div>
                  <div className={`s-visual ${s.tone}`} data-reveal data-d="1">{s.visual}</div>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section className="s-section s-wash-teal">
        <div className="s-container">
          <div className="s-head center" data-reveal>
            <span className="s-kicker">Behind the scenes</span>
            <h2 className="s-h2">Numbers you can <span className="s-serif" style={{ color: 'var(--teal-700)' }}>trust</span>, at every step.</h2>
          </div>
          <div className="s-outputs">
            <div className="s-output" data-reveal>
              <i style={{ background: 'var(--teal-300)' }} />
              <h3>Published factors</h3>
              <p>Quick estimates use documented EcobServe default assumptions; detailed measurement uses DESNZ 2025 factors and country grid data. <Link to="/methodology" className="s-link" style={{ fontSize: 15 }}>See the methodology</Link></p>
            </div>
            <div className="s-output" data-reveal data-d="1">
              <i style={{ background: 'var(--mustard-300)' }} />
              <h3>Recalculated on our servers</h3>
              <p>When you save an event, EcobServe recalculates the results from your inputs, so saved scores and certificates can't be edited by hand.</p>
            </div>
            <div className="s-output" data-reveal data-d="2">
              <i style={{ background: 'var(--olive-300)' }} />
              <h3>Verifiable certificates</h3>
              <p>Each certificate for a saved event has a unique number. Anyone can check it at <Link to="/verify" className="s-link" style={{ fontSize: 15 }}>ecobserve.com/verify</Link>.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="s-section tight">
        <div className="s-container s-split">
          <div data-reveal>
            <span className="s-kicker">Inside your workspace</span>
            <h2 className="s-h2" style={{ marginTop: 18 }}>Always know <span className="s-serif" style={{ color: 'var(--mustard-700)' }}>what's next.</span></h2>
            <p className="s-lede" style={{ marginTop: 18 }}>Your studio shows each step as done, up next or not included in your plan. Every tool ends with a clear next step, and your progress is remembered on your device.</p>
            <div className="s-hero-cta">
              <Link to="/register" className="s-btn s-btn-ink">Start your first event <ArrowRight aria-hidden="true" /></Link>
              <Link to="/pricing" className="s-btn s-btn-glass">Compare plans</Link>
            </div>
          </div>
          <div className="s-visual mustard" data-reveal aria-hidden="true">
            <div className="hw-studio">
              {steps.map((s, i) => {
                const Icon = s.icon;
                const status = i < 2 ? 'done' : i === 2 ? 'next' : 'todo';
                return (
                  <div key={s.id} className={`hw-studio-step is-${status}`}>
                    <i>{status === 'done' ? <Check size={13} /> : s.n}</i>
                    <Icon size={18} />
                    <span><b>{s.label}</b><small>{status === 'done' ? 'Done' : status === 'next' ? 'Up next' : s.optional ? 'Optional' : 'To do'}</small></span>
                  </div>
                );
              })}
              <div className="hw-studio-cta"><Calculator size={16} /> Continue: find the biggest levers <ArrowRight size={16} /></div>
              <div className="hw-studio-foot"><ShieldCheck size={14} /> 2 of 5 steps done for this event</div>
            </div>
          </div>
        </div>
      </section>

      <CtaSection />
    </SiteLayout>
  );
};

export default HowItWorks;
