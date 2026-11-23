import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL || '/api';

/** Venue screen during the event (P3-07): live travel survey results. Refreshes every 30 s. */
const LiveScreen: React.FC = () => {
  const { token = '' } = useParams();
  const [d, setD] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;
    const tick = () => fetch(`${API_URL}/public/surveys/${encodeURIComponent(token)}/live`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((x) => { if (!stop) { setD(x); setError(null); } })
      .catch(() => { if (!stop) setError('Live results are unavailable right now.'); });
    tick();
    const id = setInterval(tick, 30000);
    return () => { stop = true; clearInterval(id); };
  }, [token]);

  const surveyUrl = `${window.location.origin}/survey/${token}`;
  return (
    <div className="min-h-screen bg-[#12302a] text-white flex items-center justify-center px-6">
      <div className="w-full max-w-4xl text-center">
        {error && <p className="text-emerald-200">{error}</p>}
        {d && (
          <>
            <p className="uppercase tracking-widest text-emerald-300 text-sm">Live · {d.eventName}</p>
            <h1 className="mt-3 text-4xl sm:text-6xl font-semibold">How did we get here?</h1>
            <div className="mt-10 grid gap-6 sm:grid-cols-3">
              <div><div className="text-5xl font-bold">{d.responses}</div><div className="text-emerald-200 mt-1">travel answers so far</div></div>
              <div><div className="text-5xl font-bold">{(d.travelKg / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 })} t</div><div className="text-emerald-200 mt-1">CO₂e from their journeys</div></div>
              <div><div className="text-5xl font-bold">{d.sharedOrActiveTravelPct ?? 0}%</div><div className="text-emerald-200 mt-1">came by public transport, on foot or by bike</div></div>
            </div>
            {d.isOpen && <p className="mt-10 text-lg">Tell us how you travelled: <span className="font-semibold break-all">{surveyUrl}</span></p>}
            <p className="mt-6 text-xs text-emerald-300">Calculated by EcobServe from anonymous answers so far (DESNZ 2025 factors). Updated {new Date(d.updatedAt).toLocaleTimeString()}.</p>
          </>
        )}
      </div>
    </div>
  );
};

export default LiveScreen;
