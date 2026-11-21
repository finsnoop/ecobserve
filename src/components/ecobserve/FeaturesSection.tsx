import React, { useState, useEffect } from 'react';
import {
  Calculator, BarChart3, Lightbulb, Share2, TreePine, Shield,
  Zap, Globe, Users, Leaf, Eye, Heart
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import { useNavigate } from 'react-router-dom';
import { getPlatformStatistics, PlatformStatistics } from '@/lib/api/statistics';

interface FeaturesSectionProps {
  onNavigate: (section: string) => void;
}

const features = [
  {
    icon: Calculator,
    title: 'Carbon Calculator',
    description: 'Input venue, F&B, transport, and materials to get instant carbon, water, and waste footprint calculations.',
    color: 'from-emerald-500 to-teal-500',
    bg: 'bg-emerald-50',
    section: 'calculator',
  },
  {
    icon: BarChart3,
    title: 'Impact Dashboard',
    description: 'Visualize your environmental impact with interactive charts, industry comparisons, and trend analysis.',
    color: 'from-blue-500 to-cyan-500',
    bg: 'bg-blue-50',
    section: 'dashboard',
  },
  {
    icon: Lightbulb,
    title: 'Smart Alternatives',
    description: 'Get personalized sustainable alternatives with cost-impact trade-offs for every category.',
    color: 'from-amber-500 to-orange-500',
    bg: 'bg-amber-50',
    section: 'alternatives',
  },
  {
    icon: Share2,
    title: 'Green Score Cards',
    description: 'Generate shareable green score certificates with custom branding for social media and stakeholders.',
    color: 'from-purple-500 to-pink-500',
    bg: 'bg-purple-50',
    section: 'score',
  },
  {
    icon: TreePine,
    title: 'Carbon Offsetting',
    description: 'Carbon credit purchasing is coming: credits will be retired on a recognised registry, with the serial number on your report.',
    color: 'from-green-500 to-emerald-500',
    bg: 'bg-green-50',
    section: 'portfolio',
  },
  {
    icon: Shield,
    title: 'Certifications',
    description: 'Share a verifiable EcobServe badge showing how many events you have measured, and download an ISO 20121 reporting pack to support certification applications.',
    color: 'from-indigo-500 to-blue-500',
    bg: 'bg-indigo-50',
    section: 'certifications',
  },
];

const FeaturesSection: React.FC<FeaturesSectionProps> = ({ onNavigate }) => {
  const navigate = useNavigate();
  const [stats, setStats] = useState<PlatformStatistics>({
    eventsTracked: 0,
    co2OffsetKg: 0,
    plannersActive: 0,
    avgSatisfaction: 0,
    countries: 0,
    treesPlanted: 0,
    waterSavedLiters: 0,
    eventsThisMonth: 0,
  });

  useEffect(() => {
    getPlatformStatistics().then(setStats);
  }, []);

  const displayStats = [
    { icon: Globe, value: stats.countries > 0 ? `${stats.countries}+` : '0', label: 'Countries' },
    { icon: Users, value: stats.plannersActive > 0 ? `${stats.plannersActive.toLocaleString()}+` : '0', label: 'Active Planners' },
    { icon: TreePine, value: stats.treesPlanted > 0 ? `${(stats.treesPlanted / 1000).toFixed(1)}K+` : '0', label: 'Trees Planted' },
    { icon: Zap, value: stats.co2OffsetKg > 0 ? `${(stats.co2OffsetKg / 1000000).toFixed(1)}M` : '0', label: 'kg CO₂ Tracked' },
  ];
  return (
    <section className="eco-features py-20" data-tour="features-section">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-emerald-100 text-emerald-700 rounded-full text-sm font-medium mb-4">
            <Zap className="w-4 h-4" />
            Platform Features
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">
            Everything You Need for{' '}
            <span className="bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">
              Sustainable Events
            </span>
          </h2>
          <p className="text-gray-600 max-w-2xl mx-auto text-lg">
            From carbon calculation to social sharing, Eco<span className="italic font-light text-blue-400">b</span>Serve provides a complete toolkit for environmentally conscious event planning.
          </p>
        </div>

        {/* Features grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 mb-16">
          {features.map((feature, i) => {
            const Icon = feature.icon;
            return (
              <button
                key={i}
                onClick={() => feature.section === 'certifications' ? navigate('/certifications') : onNavigate(feature.section)}
                className="eco-feature-card group text-left p-7 transition-all duration-300"
              >
                <div className={`w-12 h-12 ${feature.bg} rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                  <Icon className={`w-6 h-6 bg-gradient-to-r ${feature.color} bg-clip-text`} style={{ color: feature.color.includes('emerald') ? '#10b981' : feature.color.includes('blue') ? '#3b82f6' : feature.color.includes('amber') ? '#f59e0b' : feature.color.includes('purple') ? '#8b5cf6' : feature.color.includes('green') ? '#22c55e' : '#6366f1' }} />
                </div>
                <h3 className="text-lg font-bold text-gray-900 mb-2 group-hover:text-emerald-700 transition-colors">
                  {feature.title}
                </h3>
                <p className="text-sm text-gray-500 leading-relaxed">
                  {feature.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* Stats */}
        {(stats.plannersActive > 0 || stats.eventsTracked > 0) && (
          <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-6">
            {displayStats.map((stat, i) => {
            const Icon = stat.icon;
            return (
              <div key={i} className="text-center p-6 bg-white rounded-2xl border border-gray-100 shadow-sm">
                <Icon className="w-8 h-8 text-emerald-500 mx-auto mb-3" />
                <div className="text-3xl font-bold text-gray-900">{stat.value}</div>
                <div className="text-sm text-gray-500 mt-1">{stat.label}</div>
              </div>
            );
          })}
          </div>
        )}

        {/* Core Values Banner */}
        <div className="eco-values mt-16 p-8 md:p-12 text-white">
          <div className="text-center mb-8">
            <h3 className="text-2xl md:text-3xl font-bold mb-3">
              Our Core Values: The <BrandLogo size="lg" variant="white" /> Promise
            </h3>
            <p className="text-emerald-100 max-w-2xl mx-auto">
              Every feature we build is guided by three principles that define who we are.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 md:gap-8">
            <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 text-center border border-white/20">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Leaf className="w-6 h-6 text-white" />
              </div>
              <h4 className="font-bold text-lg mb-1">
                <span className="text-emerald-200">Eco</span>-Friendly
              </h4>
              <p className="text-emerald-100 text-sm">
                Genuine commitment to environmental sustainability in everything we do.
              </p>
            </div>

            <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 text-center border border-white/20">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Eye className="w-6 h-6 text-white" />
              </div>
              <h4 className="font-bold text-lg mb-1">
                O<span className="italic font-light text-blue-300">b</span>servability
              </h4>
              <p className="text-blue-100 text-sm">
                Complete transparency and real-time insights into your environmental impact.
              </p>
            </div>

            <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 text-center border border-white/20">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Heart className="w-6 h-6 text-white" />
              </div>
              <h4 className="font-bold text-lg mb-1">
                <span className="text-teal-200">Serve</span> with Care
              </h4>
              <p className="text-teal-100 text-sm">
                Personalized service delivering authentic care and tailored value for every client.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
