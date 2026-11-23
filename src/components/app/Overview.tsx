import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Check, FolderOpen, Gauge, Leaf, Lock, Plus, Ruler, ArrowRight, Users, ShieldCheck, BookOpen } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { eventsApi } from '@/services/api';
import { STAGES, JourneyProgress, Tier, TIER_LABEL, canUseStage, primarySection, completedCount } from '@/lib/journey';
import type { FootprintResult } from '@/lib/carbonData';
import { getScoreTier } from '@/lib/carbonData';
import { Badge, Button, Card, EmptyState, PageHeader, Stat } from './ui';
import { formatKg, MODE_LABEL, modeTone } from './format';

interface EventRow {
  id: string;
  name: string;
  start_date?: string | null;
  event_date?: string | null;
  location?: string | null;
  attendee_count?: number | null;
  latest_footprint_mode?: string | null;
  latest_footprint_kg?: string | number | null;
  latest_per_attendee_kg?: string | number | null;
  latest_data_quality?: number | null;
  green_score?: number | null;
  quick_carbon_kg?: string | number | null;
}

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

interface OverviewProps {
  progress: JourneyProgress;
  onNavigate: (section: string) => void;
  onNewEstimate: () => void;
  /** The quick estimate in progress, once calculated. */
  estimate?: FootprintResult | null;
}

const Overview: React.FC<OverviewProps> = ({ progress, onNavigate, onNewEstimate, estimate }) => {
  const { user, subscriptionTier, canAccessFeature } = useAuth();
  const tier = subscriptionTier as Tier;
  const [events, setEvents] = useState<EventRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    eventsApi.getAll().then((r) => {
      if (!live) return;
      if (r.error) { setError(r.error); setEvents([]); } else setEvents((r.data?.events as EventRow[]) || []);
    });
    return () => { live = false; };
  }, []);

  const kpis = useMemo(() => {
    const list = events || [];
    const measured = list.filter((e) => e.latest_footprint_mode === 'measure');
    const totalMeasured = measured.reduce((s, e) => s + Number(e.latest_footprint_kg || 0), 0);
    const withQuality = list.filter((e) => e.latest_data_quality != null);
    const avgQuality = withQuality.length ? Math.round(withQuality.reduce((s, e) => s + Number(e.latest_data_quality), 0) / withQuality.length) : null;
    const today = new Date(new Date().toDateString()).getTime();
    const upcoming = list.filter((e) => { const d = e.start_date || e.event_date; return d && new Date(d).getTime() >= today; }).length;
    return { count: list.length, measured: measured.length, totalMeasured, avgQuality, upcoming };
  }, [events]);

  const done = completedCount(progress);
  const total = formatKg(kpis.totalMeasured || null);
  const loading = events === null;

  return (
    <>
      <PageHeader
        title={`${greeting()}${user?.firstName ? `, ${user.firstName}` : ''}`}
        description="Your events, footprints and reporting in one place."
        actions={<>
          <Button variant="secondary" onClick={() => onNavigate('myevents')}><FolderOpen aria-hidden="true" />All events</Button>
          <Button variant="primary" onClick={onNewEstimate}><Plus aria-hidden="true" />New estimate</Button>
        </>}
      />

      <div className="app-grid app-grid--stats" style={{ marginBottom: 16 }}>
        <Stat icon={CalendarDays} label="Events" value={loading ? '…' : kpis.count} hint={loading ? ' ' : `${kpis.upcoming} upcoming`} />
        <Stat icon={Ruler} label="Measured events" value={loading ? '…' : kpis.measured} hint="Latest footprint uses actual data" />
        <Stat icon={Leaf} label="Measured footprint" value={loading ? '…' : total.value} unit={total.unit} hint="Sum of the latest measured results" />
        <Stat icon={Gauge} label="Average data quality" value={loading ? '…' : kpis.avgQuality ?? '—'} unit={kpis.avgQuality != null ? '/ 100' : undefined} hint="100 means every category uses primary data" />
      </div>

      {estimate && (
        <Card
          className="app-estimate"
          title="Current quick estimate"
          description={progress.savedEventName ? `Saved as “${progress.savedEventName}”` : 'Not saved yet'}
          actions={<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button size="sm" variant="ghost" onClick={() => onNavigate('calculator')}>Edit inputs</Button>
            <Button size="sm" variant="secondary" onClick={() => onNavigate(canAccessFeature('planner') ? 'alternatives' : 'recommendations')}>Recommendations</Button>
            {!progress.save && <Button size="sm" variant="primary" onClick={() => onNavigate('save')}>Save event</Button>}
          </div>}
        >
          <div className="app-estimate__grid">
            {[
              [formatKg(estimate.carbonKg).value, formatKg(estimate.carbonKg).unit],
              [Math.round(estimate.waterLiters).toLocaleString(), 'litres water'],
              [Math.round(estimate.wasteKg).toLocaleString(), 'kg waste'],
              [String(estimate.greenScore), `Green score · ${getScoreTier(estimate.greenScore).name}`],
            ].map(([v, l]) => (
              <div key={l}><div className="app-stat__value" style={{ marginTop: 0 }}>{v}</div><div className="app-stat__hint" style={{ marginTop: 2 }}>{l}</div></div>
            ))}
          </div>
        </Card>
      )}

      <div className="app-grid app-grid--main">
        <Card
          title="Recent events"
          description="The latest result for each event"
          flush
          actions={kpis.count > 0 ? <Button size="sm" variant="ghost" onClick={() => onNavigate('myevents')}>View all<ArrowRight aria-hidden="true" /></Button> : undefined}
        >
          {loading ? (
            <div className="app-empty"><p>Loading events…</p></div>
          ) : (events || []).length === 0 ? (
            <EmptyState
              icon={FolderOpen}
              title={error && !canAccessFeature('planner') ? 'Saved events come with the Planner plan' : 'No events yet'}
              action={<Button variant="primary" onClick={onNewEstimate}><Plus aria-hidden="true" />Start with a quick estimate</Button>}
            >
              Estimate an event in a few minutes, save it, then measure it with real data from attendees and suppliers.
            </EmptyState>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="app-table">
                <thead>
                  <tr>
                    <th>Event</th>
                    <th className="hide-sm">Date</th>
                    <th className="r">Footprint</th>
                    <th className="hide-sm">Status</th>
                    <th className="r hide-sm">Quality</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {(events || []).slice(0, 6).map((e) => {
                    const kg = e.latest_footprint_kg ?? e.quick_carbon_kg;
                    const f = formatKg(kg != null ? Number(kg) : null);
                    return (
                      <tr key={e.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{e.name}</div>
                          <div style={{ fontSize: 12, color: 'var(--app-muted)' }}>{[e.location, e.attendee_count ? `${Number(e.attendee_count).toLocaleString()} attendees` : null].filter(Boolean).join(' · ') || '—'}</div>
                        </td>
                        <td className="hide-sm" style={{ whiteSpace: 'nowrap' }}>{fmtDate(e.start_date || e.event_date)}</td>
                        <td className="r num" style={{ whiteSpace: 'nowrap' }}>{f.value} <span style={{ color: 'var(--app-muted)', fontSize: 12 }}>{f.unit}</span></td>
                        <td className="hide-sm">
                          {e.latest_footprint_mode ? <Badge tone={modeTone(e.latest_footprint_mode)}>{MODE_LABEL[e.latest_footprint_mode] || e.latest_footprint_mode}</Badge>
                            : kg != null ? <Badge tone="outline">Quick estimate</Badge> : <Badge tone="outline">Not measured</Badge>}
                        </td>
                        <td className="r num hide-sm">{e.latest_data_quality ?? '—'}</td>
                        <td className="r"><Link className="app-btn app-btn--secondary app-btn--sm" to={`/events/${e.id}/measure`}>Open</Link></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="app-grid">
          <Card title="Getting started" description={`${done} of ${STAGES.length} steps done`} flush>
            <div style={{ padding: '0 20px 12px' }}><div className="app-progress" aria-hidden="true"><span style={{ width: `${(done / STAGES.length) * 100}%` }} /></div></div>
            {STAGES.map((s) => {
              const ok = canUseStage(s, tier);
              const isDone = progress[s.id];
              return (
                <button key={s.id} type="button" className="app-step" onClick={() => onNavigate(primarySection(s, tier))}>
                  <span className="app-step__dot" data-done={isDone}>{isDone ? <Check aria-hidden="true" /> : s.number}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontWeight: 500, color: isDone ? 'var(--app-muted)' : undefined }}>{s.title}</span>
                    {!ok && <span style={{ fontSize: 12, color: 'var(--app-soft)' }}>{TIER_LABEL[s.requiredTier]} plan</span>}
                  </span>
                  {ok ? <ArrowRight size={15} color="var(--app-soft)" aria-hidden="true" /> : <Lock size={14} color="var(--app-soft)" aria-label="Upgrade required" />}
                </button>
              );
            })}
            <div style={{ height: 8 }} />
          </Card>

          <Card title="Shortcuts" flush>
            <ul className="app-list">
              <li><Users size={16} color="var(--app-accent)" aria-hidden="true" /><Link className="app-link" to="/clients">Clients and share links</Link></li>
              <li><ShieldCheck size={16} color="var(--app-accent)" aria-hidden="true" /><Link className="app-link" to="/iso20121">ISO 20121 workspace</Link></li>
              <li><BookOpen size={16} color="var(--app-accent)" aria-hidden="true" /><Link className="app-link" to="/methodology">How we calculate</Link></li>
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
};

export default Overview;
