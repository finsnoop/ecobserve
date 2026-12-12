import ImpactScene from '@/components/experience/ImpactScene';
import React, { useState, useEffect } from 'react';
import { ArrowRight, Activity, ScanLine, ChartNoAxesCombined, FileCheck2, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTour } from '@/contexts/TourContext';
import { getPlatformStatistics, PlatformStatistics } from '@/lib/api/statistics';

interface HeroSectionProps {
  onNavigate: (section: string) => void;
}

const steps = [
  { step: '01', title: 'Input Details', desc: 'Enter your venue, catering, transport, and material choices', icon: ScanLine },
  { step: '02', title: 'Get Insights', desc: 'See your footprint calculated with published emission factors', icon: Activity },
  { step: '03', title: 'Apply Changes', desc: 'See which changes cut the most, calculated from your own figures', icon: ChartNoAxesCombined },
  { step: '04', title: 'Share & Certify', desc: 'Issue verifiable certificates for measured footprints', icon: FileCheck2 },
];

const HeroSection: React.FC<HeroSectionProps> = ({ onNavigate }) => {
  const { startTour } = useTour();
  const [stats, setStats] = useState<PlatformStatistics | null>(null);
  useEffect(() => { getPlatformStatistics().then(setStats); }, []);

  return (
    <section className="eco-hero eco-public-studio relative overflow-hidden">
      <div className="eco-hero-scene" aria-hidden="true">
        <img src="/images/original-earth-festival.jpg" alt="" />
      </div>
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="eco-hero-opening grid lg:grid-cols-[1.1fr_0.9fr] gap-12 items-center">
          <div className="space-y-8">
            <div className="eco-eyebrow"><span className="eco-status-dot" /> EVENT INTELLIGENCE. REAL IMPACT.</div>
            {stats && stats.meetsPublicThreshold && stats.eventsThisMonth > 0 && (
              <p className="text-emerald-300 text-sm">{stats.eventsThisMonth.toLocaleString()} events measured this month</p>
            )}
            <h1 className="eco-headline">Know your<br /><span>numbers.</span></h1>
            <p className="text-lg text-gray-300 max-w-xl leading-relaxed">
              Measure, track, and report your event’s carbon footprint. Start with a one-event demo, then choose the plan that fits your organisation.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/register" data-tour="hero-cta" className="eco-primary group">
                Try your first event <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link to="/pricing" className="eco-secondary">Explore plans <ArrowRight className="w-4 h-4" /></Link>
            </div>
            <div className="flex flex-wrap items-center gap-6"><p className="eco-caption">ONE EVENT. A CLEARER PICTURE.</p><button onClick={startTour} className="eco-guide-link"><Play className="w-3.5 h-3.5" aria-hidden="true" /> Take a guided tour</button></div>
          </div>
          <div className="hidden lg:flex items-center justify-center" aria-hidden="true">
            <ImpactScene />
          </div>
        </div>

        <div className="eco-process">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div><div className="eco-eyebrow mb-3">THE PROCESS / 01—04</div><h2 className="text-2xl sm:text-3xl font-semibold text-white">How It Works</h2></div>
            <p className="text-gray-400 text-sm">Four simple steps to a sustainable event</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {steps.map(({ step, title, desc, icon: Icon }) => (
              <div key={step} className="eco-step">
                <div className="flex items-center justify-between mb-6"><span className="eco-step-number">{step}</span><Icon className="w-5 h-5 text-emerald-300" /></div>
                <h3 className="text-white font-semibold mb-3">{title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>

        {stats && stats.meetsPublicThreshold && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 py-12 border-b border-white/10">
            {[
              [stats.eventsMeasured.toLocaleString(), 'Events measured'],
              [`${Math.round(stats.co2MeasuredKg / 1000).toLocaleString()}t`, 'CO₂e measured'],
              [stats.organisations.toLocaleString(), 'Organisations'],
              [stats.countries.toLocaleString(), 'Countries'],
            ].map(([value, label]) => <div key={label}><div className="text-3xl text-white font-semibold">{value}</div><p className="eco-caption mt-2">{label}</p></div>)}
          </div>
        )}

      </div>
    </section>
  );
};
export default HeroSection;
