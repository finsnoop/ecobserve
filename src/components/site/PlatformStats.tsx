import React, { useEffect, useState } from 'react';

interface Stats {
  eventsMeasured: number;
  organisations: number;
  co2MeasuredKg: number;
  countries: number;
  meetsPublicThreshold: boolean;
  generatedAt: string;
}

const API_URL = import.meta.env.VITE_API_URL || '/api';

/**
 * Live platform figures from /api/statistics. Renders nothing until there are enough
 * measured events for the figures to mean something (server-side threshold), and never
 * shows estimated or derived numbers.
 */
const PlatformStats: React.FC = () => {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    fetch(`${API_URL}/statistics`)
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => setStats(b?.data ?? null))
      .catch(() => setStats(null));
  }, []);

  if (!stats?.meetsPublicThreshold) return null;
  const t = (kg: number) => (kg / 1000).toLocaleString(undefined, { maximumFractionDigits: 0 });

  return (
    <section className="bg-gradient-to-br from-emerald-500 to-teal-600 rounded-3xl shadow-xl p-8 md:p-12 text-white">
      <h2 className="text-3xl font-bold text-center mb-8">EcobServe so far</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
        <div><div className="text-4xl font-bold mb-2">{stats.eventsMeasured.toLocaleString()}</div><div className="text-emerald-100">Events measured</div></div>
        <div><div className="text-4xl font-bold mb-2">{stats.organisations.toLocaleString()}</div><div className="text-emerald-100">Organisations</div></div>
        <div><div className="text-4xl font-bold mb-2">{t(stats.co2MeasuredKg)} t</div><div className="text-emerald-100">CO₂e measured</div></div>
        <div><div className="text-4xl font-bold mb-2">{stats.countries.toLocaleString()}</div><div className="text-emerald-100">Countries</div></div>
      </div>
      <p className="text-center text-xs text-emerald-100 mt-6">Live counts from the platform, updated {new Date(stats.generatedAt).toLocaleDateString()}. "Measured" means calculated in EcobServe, not reduced or offset.</p>
    </section>
  );
};

export default PlatformStats;
