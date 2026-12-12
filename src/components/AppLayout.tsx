import { useTour } from '@/contexts/TourContext';
import { useAuth } from '@/contexts/AuthContext';
import { useSettings } from '@/contexts/SettingsContext';
import { useLocation } from 'react-router-dom';
import './ecobserve/ecobserve.css';
import React, { useState, useRef, useMemo, useEffect } from 'react';
import { calculateFootprintV2, type V2Inputs } from '@shared/footprint-v2';
import Navbar from './ecobserve/Navbar';
import HeroSection from './ecobserve/HeroSection';
import EventsList from './app/EventsList';
import Footer from './ecobserve/Footer';
import AppShell from './app/AppShell';
import Overview from './app/Overview';
import AIAssistant from './ecobserve/AIAssistant';
import AuthGate from './ecobserve/AuthGate';
import { SubscriptionUsageBadge } from './subscription/SubscriptionUsageBadge';
import { NextStep } from './journey/JourneyNav';
import { Notice } from './app/ui';
import { emptyInputs } from './footprint/FootprintForm';
import { CalculatorPanel, CertificatePanel, CostsPanel, LeversPanel, PlanPanel, ResultsPanel, SavePanel } from './workspace/Panels';
import { useWorkspace, stageForSection, Tier } from '@/lib/journey';

/** Topbar titles for the workspace tools. */
const SECTION_TITLE: Record<string, string> = {
  hero: 'Overview', preassessment: 'Plan an event', calculator: 'Calculator', costsavings: 'Cost & savings',
  dashboard: 'Results & sources', save: 'Save event', myevents: 'Events', alternatives: 'Reduction levers',
  score: 'Certificates',
};

/** Old section ids that now live elsewhere. */
const ALIAS: Record<string, string> = { recommendations: 'alternatives', portfolio: 'myevents' };

const SECTIONS = ['hero', 'features', 'preassessment', 'save', 'calculator', 'costsavings', 'dashboard', 'myevents', 'alternatives', 'score'];

const AppLayout: React.FC = () => {
  const { hash } = useLocation();
  const { isAuthenticated, user, organization, subscriptionTier } = useAuth();
  const { settings } = useSettings();
  const tier = subscriptionTier as Tier;
  const ws = useWorkspace(isAuthenticated, `${user?.id || 'guest'}:${organization?.id || ''}`);
  const { isRunning: isTourRunning } = useTour();
  const [activeSection, setActiveSection] = useState('hero');
  const [myEventsKey, setMyEventsKey] = useState(0);
  const heroRef = useRef<HTMLDivElement>(null);
  const featuresRef = useRef<HTMLDivElement>(null);

  const inputs: V2Inputs = ws.state.inputs ?? emptyInputs('estimate', 100, 'ZA');
  const setInputs = (next: V2Inputs) => ws.update({ inputs: next });
  const hasInputs = ws.progress.measure && !!ws.state.inputs;
  const result = useMemo(() => (hasInputs && ws.state.inputs ? calculateFootprintV2(ws.state.inputs) : null), [hasInputs, ws.state.inputs]);
  const progress = ws.progress;

  const handleNavigate = (target: string) => {
    let section = ALIAS[target] || target;
    if (isAuthenticated && section === 'features') section = 'hero';
    setActiveSection(section);
    if (section === 'hero' && window.location.hash) window.history.replaceState(null, '', window.location.pathname);
    if (isAuthenticated) return;
    // Signed-out visitors see the marketing page; app-only sections fall back to the platform overview.
    const el = (section === 'hero' ? heroRef : featuresRef).current;
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    // Each tool is its own page inside the shell: start it at the top.
    const frame = window.requestAnimationFrame(() => window.scrollTo({ top: 0 }));
    return () => window.cancelAnimationFrame(frame);
  }, [activeSection, isAuthenticated]);

  // Visiting an improvement tool counts as completing the Improve step.
  useEffect(() => {
    if (isAuthenticated && ws.loaded && stageForSection(activeSection)?.id === 'improve' && hasInputs && !progress.improve) ws.complete('improve');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection, isAuthenticated, hasInputs, ws.loaded]);

  // Open the section named in the URL hash (e.g. links from other pages to /#calculator).
  useEffect(() => {
    const section = ALIAS[hash.slice(1)] || hash.slice(1);
    if (SECTIONS.includes(section)) setActiveSection(section);
  }, [hash]);

  const startNewEvent = () => {
    ws.reset();
    handleNavigate('calculator');
  };

  const handleCalculatorComplete = () => {
    ws.update({ inputs, progress: { measure: true } });
    handleNavigate('dashboard');
  };

  const handleLoadEvent = (loaded: V2Inputs, event: { id: string; name: string }) => {
    ws.update({ inputs: loaded, progress: { measure: true, save: true, savedEventId: event.id, savedEventName: event.name, certify: false } });
    handleNavigate('dashboard');
  };

  if (!isAuthenticated) {
    // `/` shows the marketing home to visitors (see pages/Index); this is a fallback only.
    return (
      <div className="eco-site min-h-screen">
        <Navbar onNavigate={handleNavigate} activeSection={activeSection} />
        <div ref={heroRef}><HeroSection onNavigate={handleNavigate} /></div>
        <div ref={featuresRef} />
        <Footer onNavigate={handleNavigate} />
      </div>
    );
  }

  const show = (section: string) => isTourRunning || activeSection === section;
  const showOverview = activeSection === 'hero' || isTourRunning;
  const currency = ws.state.costs?.currency || settings?.currencyCode || 'USD';

  return (
    <AppShell active={activeSection} title={SECTION_TITLE[activeSection] || 'Workspace'} onSection={handleNavigate} onNewEstimate={startNewEvent}>
      <div ref={heroRef} hidden={!showOverview}>
        <Overview progress={progress} onNavigate={handleNavigate} onNewEstimate={startNewEvent} estimate={result} />
      </div>

      <div hidden={!show('myevents')}>
        <AuthGate feature="Events" description="Save, manage and measure all your events in one place, and compare them over time." requiredTier="planner">
          <EventsList key={myEventsKey} onLoadEvent={handleLoadEvent} onNavigate={handleNavigate} />
        </AuthGate>
      </div>

      {/* Workspace tools keep their own styling inside the shell. */}
      <div className="eco-site eco-workspace-app" hidden={!isTourRunning && (activeSection === 'hero' || activeSection === 'myevents')}>
        <div data-workspace-panel className="mb-4">
          <SubscriptionUsageBadge />
        </div>
        {ws.saveError && <div data-workspace-panel className="mb-4"><Notice tone="amber">{ws.saveError}</Notice></div>}

        <div data-workspace-panel hidden={!show('preassessment')}>
          <AuthGate feature="Plan an event" description="Create the event in your workspace and build its estimate and plan with the detailed calculator." requiredTier="planner">
            <PlanPanel onCreated={(e) => { ws.update({ progress: { plan: true, save: true, savedEventId: e.id, savedEventName: e.name } }); setMyEventsKey((k) => k + 1); }} />
          </AuthGate>
        </div>

        <div data-workspace-panel hidden={!show('calculator')} data-tour="calculator">
          <AuthGate feature="Footprint calculator" description="Calculate your event's footprint with published emission factors. Sign in so your work is saved." requiredTier="explorer">
            {ws.loaded
              ? <CalculatorPanel inputs={inputs} setInputs={setInputs} onNavigate={handleNavigate} savedEventName={progress.savedEventName} onDone={handleCalculatorComplete} />
              : <p className="app-muted">Loading your workspace…</p>}
          </AuthGate>
        </div>

        <div data-workspace-panel hidden={!show('dashboard')}>
          <ResultsPanel inputs={hasInputs ? inputs : undefined} onNavigate={handleNavigate} />
        </div>

        <div data-workspace-panel hidden={!show('alternatives')}>
          <LeversPanel inputs={hasInputs ? inputs : undefined} format={ws.state.format} update={ws.update} onNavigate={handleNavigate} />
        </div>

        <div data-workspace-panel hidden={!show('costsavings')}>
          <AuthGate feature="Cost & savings" description="Value the reductions at your own carbon price and electricity tariff." requiredTier="planner">
            <CostsPanel inputs={hasInputs ? inputs : undefined} costs={ws.state.costs} update={ws.update} defaultCurrency={currency} onNavigate={handleNavigate} />
          </AuthGate>
        </div>

        <div data-workspace-panel hidden={!show('save')}>
          <AuthGate feature="Save & track events" description="Save events to your workspace, compare them over time and issue verifiable certificates." requiredTier="planner">
            <SavePanel
              inputs={hasInputs ? inputs : undefined}
              savedEventId={progress.savedEventId}
              onSaved={(e) => { ws.update({ progress: { save: true, savedEventId: e.id, savedEventName: e.name } }); setMyEventsKey((k) => k + 1); }}
              onNavigate={handleNavigate}
            />
          </AuthGate>
        </div>

        <div data-workspace-panel hidden={!show('score')}>
          <AuthGate feature="Footprint certificates" description="Issue a certificate for a measured footprint, with a number anyone can verify online." requiredTier="planner">
            <CertificatePanel savedEventId={progress.savedEventId} savedEventName={progress.savedEventName} onIssued={() => ws.complete('certify')} onNavigate={handleNavigate} />
          </AuthGate>
        </div>

        <NextStep activeSection={activeSection} progress={progress} tier={tier} onNavigate={handleNavigate} />
      </div>

      <AIAssistant />
    </AppShell>
  );
};

export default AppLayout;
