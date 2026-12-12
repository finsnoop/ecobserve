import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SiteLayout, PageHero } from '@/components/site/SiteChrome';

const API_URL = import.meta.env.VITE_API_URL || '/api';

interface Table {
  minimumSample: number;
  totalEvents: number;
  byEventType: Array<{ eventType: string; sampleSize: number; medianKgPerAttendee: number; p25: number; p75: number }>;
  generatedAt: string;
}

/** Public benchmark table: anonymised medians from EcobServe events (P3-04). */
const Benchmarks: React.FC = () => {
  const [data, setData] = useState<Table | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch(`${API_URL}/public/benchmarks`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setData).catch(() => setFailed(true));
  }, []);

  return (
    <SiteLayout>
      <PageHero
        kicker="Benchmarks"
        title={<>How events on EcobServe <span className="s-serif">compare.</span></>}
        lede="Medians of kg CO₂e per attendee across events measured on EcobServe, by event type. Anonymised and aggregated; organisations can opt out."
      />
      <section className="s-section tight" style={{ paddingTop: 0 }}>
        <div className="s-container">
          {failed && <p>Benchmarks could not be loaded right now.</p>}
          {!data && !failed && <p aria-busy="true">Loading…</p>}
          {data && (
            <>
              {data.byEventType.length === 0 ? (
                <div className="s-note" style={{ marginBottom: 24 }}>
                  <div>
                    <b>Not enough data yet</b>
                    <p>A median is published for an event type once at least {data.minimumSample} events of that type have been measured.
                      {' '}{data.totalEvents} events contribute so far. We do not publish an invented range in the meantime.</p>
                  </div>
                </div>
              ) : (
                <div className="s-table-wrap" style={{ marginBottom: 32 }}>
                  <table className="s-table">
                    <thead><tr><th>Event type</th><th>Events</th><th>25th percentile</th><th>Median</th><th>75th percentile</th></tr></thead>
                    <tbody>
                      {data.byEventType.map((r) => (
                        <tr key={r.eventType}><td style={{ textTransform: 'capitalize' }}>{r.eventType}</td><td className="num">{r.sampleSize}</td><td className="num">{r.p25}</td><td className="num">{r.medianKgPerAttendee}</td><td className="num">{r.p75}</td></tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="s-table-note">kg CO₂e per attendee, latest saved result per event. Updated {new Date(data.generatedAt).toLocaleDateString()}.</p>
                </div>
              )}
              <p className="s-body">Every contributing result is calculated with the same sourced engine and factors. See the <Link to="/methodology" style={{ textDecoration: 'underline' }}>methodology</Link>.</p>
            </>
          )}
        </div>
      </section>
    </SiteLayout>
  );
};

export default Benchmarks;
