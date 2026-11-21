import JourneyWelcome from './experience/JourneyWelcome';
import { useTour } from '@/contexts/TourContext';
import { useAuth } from '@/contexts/AuthContext';
import { useLocation } from 'react-router-dom';
import './ecobserve/ecobserve.css';
import React, { useState, useRef, useMemo, useEffect } from 'react';
import Navbar from './ecobserve/Navbar';
import HeroSection from './ecobserve/HeroSection';
import EventProfileAssessment from './ecobserve/EventProfileAssessment';
import AttendeeTravel from './ecobserve/AttendeeTravel';
import VenueSustainability from './ecobserve/VenueSustainability';
import CateringMaterials from './ecobserve/CateringMaterials';
import FormatOptimizer from './ecobserve/FormatOptimizer';
import CarbonCalculator from './ecobserve/CarbonCalculator';
import CostSavingsCalculator from './ecobserve/CostSavingsCalculator';
import DashboardMetrics from './ecobserve/DashboardMetrics';
import AlternativesSection from './ecobserve/AlternativesSection';
import BasicRecommendations from './ecobserve/BasicRecommendations';
import GreenScoreCard from './ecobserve/GreenScoreCard';
import EventPortfolio from './ecobserve/EventPortfolio';
import MyEvents from './ecobserve/MyEvents';
import Footer from './ecobserve/Footer';
import AIAssistant from './ecobserve/AIAssistant';
import AuthGate from './ecobserve/AuthGate';
import { SubscriptionUsageBadge } from './subscription/SubscriptionUsageBadge';
import { JourneyBar, NextStep } from './journey/JourneyNav';
import SaveEventPanel from './journey/SaveEventPanel';
import { useJourneyProgress, stageForSection, Tier } from '@/lib/journey';
import { EventInputs, defaultInputs, calculateFootprint, getAlternatives } from '@/lib/carbonData';
import { EventProfileData, AttendeeData, VenueData, CateringData, MaterialLevel, EventFormat } from '@/lib/preAssessmentData';

const AppLayout: React.FC = () => {
  const { hash } = useLocation();
  const { isAuthenticated, user, subscriptionTier } = useAuth();
  const tier = subscriptionTier as Tier;
  const journey = useJourneyProgress(user?.id);
  const { isRunning: isTourRunning } = useTour();
  const [hasCalculated, setHasCalculated] = useState(false);
  const [activeSection, setActiveSection] = useState('hero');
  const [inputs, setInputs] = useState<EventInputs>(defaultInputs);
  const [myEventsKey, setMyEventsKey] = useState(0);

  // Pre-assessment state
  const [eventProfile, setEventProfile] = useState<EventProfileData | null>(null);
  const [attendeeData, setAttendeeData] = useState<AttendeeData | null>(null);
  const [venueData, setVenueData] = useState<VenueData | null>(null);
  const [cateringData, setCateringData] = useState<{ catering: CateringData; materialsLevel: MaterialLevel; hasSwagBags: boolean } | null>(null);
  const [selectedFormat, setSelectedFormat] = useState<EventFormat>('hybrid');
  const [preAssessmentStep, setPreAssessmentStep] = useState(0);

  // Section refs
  const heroRef = useRef<HTMLDivElement>(null);
  const featuresRef = useRef<HTMLDivElement>(null);
  const preAssessmentRef = useRef<HTMLDivElement>(null);
  const saveRef = useRef<HTMLDivElement>(null);
  const recommendationsRef = useRef<HTMLDivElement>(null);
  const calculatorRef = useRef<HTMLDivElement>(null);
  const costsavingsRef = useRef<HTMLDivElement>(null);
  const dashboardRef = useRef<HTMLDivElement>(null);
  const myeventsRef = useRef<HTMLDivElement>(null);
  const alternativesRef = useRef<HTMLDivElement>(null);
  const scoreRef = useRef<HTMLDivElement>(null);
  const portfolioRef = useRef<HTMLDivElement>(null);

  const refsMap = useRef<Record<string, React.RefObject<HTMLDivElement>>>({
    hero: heroRef,
    features: featuresRef,
    preassessment: preAssessmentRef,
    save: saveRef,
    calculator: calculatorRef,
    recommendations: recommendationsRef,
    costsavings: costsavingsRef,
    dashboard: dashboardRef,
    myevents: myeventsRef,
    alternatives: alternativesRef,
    score: scoreRef,
    portfolio: portfolioRef,
  });

  const handleNavigate = (section: string) => {
    if (isAuthenticated && section === 'features') section = 'hero';
    setActiveSection(section);

    // Clear hash from URL if navigating to hero (home)
    if (section === 'hero' && window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname);
    }

    // Signed-in panels become visible on the next render; the effect below scrolls them.
    if (isAuthenticated) return;
    // Signed-out visitors see the marketing page; app-only sections fall back to the platform overview.
    const ref = refsMap.current[section]?.current ? refsMap.current[section] : refsMap.current.features;
    if (ref?.current) {
      const offset = 80;
      const top = ref.current.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    const frame = window.requestAnimationFrame(() => {
      if (activeSection === 'hero') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const target = refsMap.current[activeSection]?.current;
      if (target) window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 145, behavior: 'smooth' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeSection, isAuthenticated]);

  const result = useMemo(() => calculateFootprint(inputs), [inputs]);
  const alternatives = useMemo(() => getAlternatives(inputs), [inputs]);

  // Restore the event in progress after a reload.
  const restoredFor = useRef<string | null>(null);
  useEffect(() => {
    const key = user?.id || 'guest';
    if (restoredFor.current === key) return;
    restoredFor.current = key;
    if (journey.progress.measure && journey.progress.inputs) {
      setInputs(journey.progress.inputs);
      setHasCalculated(true);
    }
  }, [user?.id, journey.progress]);

  // Visiting an improvement tool counts as completing the Improve step.
  useEffect(() => {
    if (isAuthenticated && stageForSection(activeSection)?.id === 'improve' && hasCalculated) journey.complete('improve');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection, isAuthenticated, hasCalculated]);

  const startNewEvent = () => {
    journey.reset();
    setInputs(defaultInputs);
    setHasCalculated(false);
    setEventProfile(null); setAttendeeData(null); setVenueData(null); setCateringData(null); setPreAssessmentStep(0);
    handleNavigate('hero');
  };

  const handleCalculatorComplete = () => {
    setHasCalculated(true);
    journey.update({ measure: true, inputs, save: false, certify: false, savedEventId: undefined, savedEventName: undefined });
    setTimeout(() => handleNavigate('hero'), 100);
  };

  const handleShareResults = () => {
    handleNavigate('score');
  };

  const handleLoadEvent = (loadedInputs: EventInputs) => {
    setInputs(loadedInputs);
  };

  const handleSaveSuccess = () => {
    // Force MyEvents to re-fetch by changing key
    setMyEventsKey(prev => prev + 1);
    journey.complete('save');
  };

  // Preserve existing section destinations when returning from another page.
  useEffect(() => {
    const section = hash.slice(1);
    if (!Object.prototype.hasOwnProperty.call(refsMap.current, section)) return;
    const frame = window.requestAnimationFrame(() => {
      const target = refsMap.current[section]?.current;
      if (!target) return;
      setActiveSection(section);
      window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [hash]);

  return (
    <div className={`eco-site min-h-screen ${isAuthenticated ? 'eco-workspace-app' : ''}`}>
      <Navbar onNavigate={handleNavigate} activeSection={activeSection} />

      <div ref={heroRef} data-workspace-panel hidden={isAuthenticated && !isTourRunning && activeSection !== 'hero'}>
        {isAuthenticated ? <JourneyWelcome onNavigate={handleNavigate} hasCalculated={hasCalculated} result={result} progress={journey.progress} onNewEvent={startNewEvent} /> : <HeroSection onNavigate={handleNavigate} />}
      </div>

      {isAuthenticated && activeSection !== 'hero' && (
        <JourneyBar activeSection={activeSection} progress={journey.progress} tier={tier} onNavigate={handleNavigate} />
      )}

      {/* App panels are for signed-in users; visitors see the marketing sections above. */}
      {isAuthenticated && <>
      {/* Subscription Usage Badge - Shows event limits */}
      <div hidden={isAuthenticated && !isTourRunning && activeSection === 'hero'} data-workspace-panel className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <SubscriptionUsageBadge />
      </div>

      {/* Premium Feature: Pre-Assessment Suite */}
      <div ref={preAssessmentRef} data-workspace-panel hidden={isAuthenticated && !isTourRunning && activeSection !== 'preassessment'}>
        <AuthGate
          feature="Smart Event Assessment"
          description="Our intelligent pre-assessment suite analyzes your event profile, attendee travel, venue sustainability, catering impact, and format options to predict your carbon footprint before detailed calculations."
        >
          {/* Step 1: Event Profile Assessment */}
          {preAssessmentStep >= 0 && (
            <EventProfileAssessment
              onComplete={(data) => {
                setEventProfile(data);
                setPreAssessmentStep(1);
              }}
              onDataChange={setEventProfile}
            />
          )}

          {/* Step 2: Attendee & Travel Intelligence */}
          {preAssessmentStep >= 1 && eventProfile && (
            <AttendeeTravel
              totalAttendees={eventProfile.expectedAttendees}
              durationDays={eventProfile.durationDays}
              onComplete={(data) => {
                setAttendeeData(data);
                setPreAssessmentStep(2);
              }}
              onDataChange={setAttendeeData}
            />
          )}

          {/* Step 3: Venue Sustainability Scorecard */}
          {preAssessmentStep >= 2 && eventProfile && (
            <VenueSustainability
              durationHours={eventProfile.durationDays * eventProfile.durationHoursPerDay}
              onComplete={(data) => {
                setVenueData(data);
                setPreAssessmentStep(3);
              }}
              onDataChange={setVenueData}
            />
          )}

          {/* Step 4: Catering & Materials Impact */}
          {preAssessmentStep >= 3 && eventProfile && (
            <CateringMaterials
              attendees={eventProfile.expectedAttendees}
              durationDays={eventProfile.durationDays}
              onComplete={(data) => {
                setCateringData(data);
                setPreAssessmentStep(4);
              }}
              onDataChange={setCateringData}
            />
          )}

          {/* Step 5: Format Optimizer */}
          {preAssessmentStep >= 4 && eventProfile && attendeeData && (
            <FormatOptimizer
              attendees={eventProfile.expectedAttendees}
              avgTravelDistance={
                attendeeData.profiles.reduce((sum, p) => sum + p.avgDistanceKm * (p.percentage / 100), 0)
              }
              durationDays={eventProfile.durationDays}
              onComplete={(format) => {
                setSelectedFormat(format);
                setPreAssessmentStep(5);
                journey.complete('plan');
                handleNavigate('calculator');
              }}
            />
          )}
        </AuthGate>
      </div>

      {/* Event Footprint Calculator - Requires Login (Explorer tier minimum) */}
      <div ref={calculatorRef} data-workspace-panel hidden={isAuthenticated && !isTourRunning && activeSection !== 'calculator'} data-tour="calculator">
        <AuthGate
          feature="Event Footprint Calculator"
          description="Calculate your event's carbon footprint with real-time metrics and actionable insights. Login required to track your usage."
          requiredTier="explorer"
        >
          <CarbonCalculator
            onComplete={handleCalculatorComplete}
            inputs={inputs}
            setInputs={setInputs}
          />
        </AuthGate>
      </div>

      {/* Free Feature: Basic Recommendations - Available to Explorer */}
      <div ref={recommendationsRef} data-workspace-panel hidden={isAuthenticated && !isTourRunning && activeSection !== 'recommendations'}><BasicRecommendations inputs={inputs} showEmptyState={isAuthenticated} /></div>

      {/* Premium Feature: Cost & Savings Calculator - Requires Planner */}
      <div ref={costsavingsRef} data-workspace-panel hidden={isAuthenticated && !isTourRunning && activeSection !== 'costsavings'}>
        <AuthGate
          feature="Cost & Savings Calculator"
          description="Discover the financial value of reducing carbon emissions, including cost savings, ROI comparisons, and potential tax incentives."
          requiredTier="planner"
        >
          <CostSavingsCalculator
            carbonInputs={inputs}
            carbonResult={result}
          />
        </AuthGate>
      </div>

      {/* Premium Feature: Dashboard Metrics - Requires Impact Leader */}
      <div ref={dashboardRef} data-workspace-panel hidden={isAuthenticated && !isTourRunning && activeSection !== 'dashboard'}>
        <AuthGate
          feature="Impact Dashboard"
          description="Track your event's environmental impact with detailed metrics, visualizations, and progress tracking."
          requiredTier="impact"
        >
          <DashboardMetrics
            result={result}
            inputs={inputs}
            onShare={handleShareResults}
            onSaveSuccess={handleSaveSuccess}
          />
        </AuthGate>
      </div>

      {/* Journey step 4: save the event (Planner and above) */}
      <div ref={saveRef} data-workspace-panel hidden={!isTourRunning && activeSection !== 'save'}>
        <AuthGate feature="Save & track events" description="Save events to your workspace, compare them over time and issue verifiable certificates." requiredTier="planner">
          <SaveEventPanel
            result={result}
            inputs={inputs}
            hasCalculated={hasCalculated}
            savedEventName={journey.progress.savedEventName}
            onSaved={(id, name) => { journey.update({ save: true, savedEventId: id, savedEventName: name }); setMyEventsKey((k) => k + 1); }}
            onNavigate={handleNavigate}
          />
        </AuthGate>
      </div>

      {/* Premium Feature: My Events - Requires Planner */}
      <div ref={myeventsRef} data-workspace-panel hidden={isAuthenticated && !isTourRunning && activeSection !== 'myevents'}>
        <AuthGate
          feature="My Events"
          description="Save, manage, and track all your events in one place. Compare performance over time."
          requiredTier="planner"
        >
          <MyEvents
            key={myEventsKey}
            onLoadEvent={handleLoadEvent}
            onNavigate={handleNavigate}
          />
        </AuthGate>
      </div>

      {/* Premium Feature: Smart Recommendations - Requires Planner */}
      <div ref={alternativesRef} data-workspace-panel hidden={isAuthenticated && !isTourRunning && activeSection !== 'alternatives'}>
        <AuthGate
          feature="Smart Recommendations"
          description="Get AI-powered recommendations for sustainable alternatives to reduce your event's carbon footprint."
          requiredTier="planner"
        >
          <AlternativesSection alternatives={alternatives} />
        </AuthGate>
      </div>

      {/* Premium Feature: Green Score Card - Requires Planner */}
      <div ref={scoreRef} data-workspace-panel hidden={isAuthenticated && !isTourRunning && activeSection !== 'score'}>
        <AuthGate
          feature="Green Score Card"
          description="Generate shareable sustainability certificates to showcase your commitment to the environment."
          requiredTier="planner"
        >
          <GreenScoreCard
            result={result}
            inputs={inputs}
            savedEvent={journey.progress.savedEventId ? { id: journey.progress.savedEventId, name: journey.progress.savedEventName || 'your event' } : undefined}
            onCertified={() => journey.complete('certify')}
            onNavigate={handleNavigate}
          />
        </AuthGate>
      </div>

      {/* Free Feature: Event Portfolio (showcases success stories) */}
      <div ref={portfolioRef} data-workspace-panel hidden={isAuthenticated && !isTourRunning && activeSection !== 'portfolio'}>
        <EventPortfolio />
      </div>
      </>}

      {isAuthenticated && activeSection !== 'hero' && (
        <NextStep activeSection={activeSection} progress={journey.progress} tier={tier} onNavigate={handleNavigate} />
      )}

      <Footer onNavigate={handleNavigate} />

      <AIAssistant />
    </div>
  );
};

export default AppLayout;
