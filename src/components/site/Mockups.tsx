import React from 'react';
import {
  LayoutGrid, CalendarDays, Calculator, Lightbulb, FileBarChart, BadgeCheck,
  MonitorPlay, Salad, Bus, ChevronDown, Leaf,
} from 'lucide-react';
import { BrandMark } from '@/components/ecobserve/BrandLogo';

/* All figures below describe one illustrative event so every mock tells the same story:
   450 attendees, 3 days, 22.6 t CO2e (≈50 kg per attendee, inside the 45–62.5 kg
   indoor-conference benchmark in CALCULATOR_METHODOLOGY.md). */

export const categoryRows = [
  { label: 'Attendee travel', t: 13.1, share: 58 },
  { label: 'Catering', t: 4.3, share: 19 },
  { label: 'Venue energy', t: 3.4, share: 15 },
  { label: 'Materials & waste', t: 1.8, share: 8 },
];

export const opportunities = [
  { icon: MonitorPlay, title: 'Hybrid stream for international guests', note: 'Travel', save: '−3.9 t' },
  { icon: Salad, title: 'Plant-forward menu on days 2–3', note: 'Catering', save: '−1.6 t' },
  { icon: Bus, title: 'Shuttles from transit hubs', note: 'Travel', save: '−1.2 t' },
];

const Bars: React.FC = () => (
  <ul className="s-bars" style={{ margin: 0, padding: 0 }}>
    {categoryRows.map((r) => (
      <li key={r.label}>
        <span>{r.label}</span>
        <div className="s-bar"><i style={{ width: `${r.share}%` }} /></div>
        <span>{r.t.toFixed(1)} t</span>
      </li>
    ))}
  </ul>
);

const Recs: React.FC = () => (
  <div className="s-recs">
    {opportunities.map(({ icon: Icon, title, note, save }) => (
      <div className="s-rec" key={title}>
        <i><Icon aria-hidden="true" /></i>
        <span><b>{title}</b><small>{note}</small></span>
        <em>{save}</em>
      </div>
    ))}
  </div>
);

/** Full product dashboard in a browser frame. */
export const DashboardMock: React.FC = () => (
  <div className="s-window" role="img" aria-label="EcobServe dashboard showing an illustrative event: 22.6 tonnes CO2e, 61,200 litres of water, 0.9 tonnes of waste and a green score of 64 (Silver).">
    <div className="s-window-bar" aria-hidden="true"><i /><i /><i /><span>app.ecobserve.com/events/partner-summit</span></div>
    <div className="s-app" aria-hidden="true">
      <aside className="s-app-side">
        <div className="s-logo"><BrandMark /><span><b>eco</b><i>b</i><span>serve</span></span></div>
        <div className="on"><LayoutGrid />Overview</div>
        <div><CalendarDays />My events</div>
        <div><Calculator />Calculator</div>
        <div><Lightbulb />Recommendations</div>
        <div><FileBarChart />Reports</div>
        <div><BadgeCheck />Certificates</div>
      </aside>
      <div className="s-app-main">
        <div className="s-app-top">
          <div>
            <h4>Annual Partner Summit</h4>
            <p>Cape Town · 3 days · 450 attendees</p>
          </div>
          <span className="s-tag">Illustrative data</span>
        </div>
        <div className="s-kpis">
          <div className="s-kpi"><small><i style={{ background: 'var(--carbon)' }} />Carbon</small><strong>22.6<em>t CO₂e</em></strong><span className="delta">−18% vs first estimate</span></div>
          <div className="s-kpi"><small><i style={{ background: 'var(--water)' }} />Water</small><strong>61.2k<em>litres</em></strong><span className="delta">136 L per attendee</span></div>
          <div className="s-kpi"><small><i style={{ background: 'var(--waste)' }} />Waste</small><strong>0.9<em>tonnes</em></strong><span className="delta">2.0 kg per attendee</span></div>
          <div className="s-kpi"><small><i style={{ background: 'var(--teal-300)' }} />Green score</small><strong>64<em>/ 100</em></strong><span className="delta">Silver tier</span></div>
        </div>
        <div className="s-app-grid">
          <div className="s-panel"><h5>Emissions by category <span>t CO₂e</span></h5><Bars /></div>
          <div className="s-panel"><h5>Top opportunities <span>est. saving</span></h5><Recs /></div>
        </div>
      </div>
    </div>
  </div>
);

/** Calculator inputs + live result (Product → Measure). */
export const CalculatorMock: React.FC = () => (
  <div aria-hidden="true">
    <div className="s-card">
      <div className="s-field"><label>Event type</label><div>Conference<ChevronDown /></div></div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div className="s-field"><label>Attendees</label><div>450</div></div>
        <div className="s-field"><label>Duration</label><div>3 days</div></div>
      </div>
      <div className="s-field" style={{ marginBottom: 0 }}>
        <label>Venue energy</label>
        <div className="s-seg" style={{ height: 'auto', border: 0, padding: 4 }}>
          <span>Grid</span><span className="on">Hybrid</span><span>Renewable</span><span>Solar</span>
        </div>
      </div>
    </div>
    <div className="s-card ink">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 12.5, color: '#a9b8ad' }}>Estimated footprint</div>
          <div style={{ fontSize: 40, fontWeight: 600, letterSpacing: '-.04em', color: 'var(--mustard-300)', lineHeight: 1.1 }}>22.6 t <span style={{ fontSize: 15, color: '#cfd9d2', fontWeight: 500, letterSpacing: 0 }}>CO₂e</span></div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 13, color: '#cfd9d2' }}>50 kg per attendee<br /><span style={{ color: '#a9b8ad' }}>Conference avg. 45–62 kg</span></div>
      </div>
    </div>
  </div>
);

/** Ranked recommendations (Product → Reduce). */
export const RecommendationsMock: React.FC = () => (
  <div aria-hidden="true">
    {opportunities.map(({ icon: Icon, title, note, save }, i) => (
      <div className="s-card" key={title} style={{ display: 'grid', gridTemplateColumns: '40px 1fr auto', gap: 14, alignItems: 'center', padding: 16 }}>
        <span style={{ display: 'grid', placeItems: 'center', width: 40, height: 40, borderRadius: 12, background: ['var(--mustard-200)', 'var(--teal-200)', 'var(--olive-200)'][i], color: 'var(--ink)' }}><Icon size={18} /></span>
        <span>
          <b style={{ display: 'block', fontSize: 15, fontWeight: 600 }}>{title}</b>
          <small style={{ fontSize: 13, color: 'var(--muted)' }}>{note} · {['Biggest lever', 'Often cost-neutral', 'Low effort'][i]}</small>
        </span>
        <em style={{ fontStyle: 'normal', fontFamily: 'var(--font-mono)', fontWeight: 500, color: 'var(--teal-700)' }}>{save}</em>
      </div>
    ))}
  </div>
);

/** Green score certificate (Product → Prove). */
export const CertificateMock: React.FC<{ compact?: boolean }> = ({ compact }) => (
  <div className="s-cert" aria-hidden="true" style={compact ? undefined : { padding: 28 }}>
    <div className="s-cert-top"><span>Green score certificate</span><Leaf size={16} color="var(--olive-700)" /></div>
    <h4 style={compact ? undefined : { fontSize: 40 }}>Annual Partner Summit</h4>
    <p>Cape Town · 3 days · 450 attendees · Illustrative</p>
    <div className="s-cert-score">
      <div className="s-ring" data-v="64" style={{ ['--p' as string]: 64 } as React.CSSProperties} />
      <div><b>Silver · 22.6 t CO₂e</b><small>18% below first estimate</small></div>
    </div>
  </div>
);

export const MiniForm: React.FC = () => (
  <div className="s-mini-form" aria-hidden="true">
    <div><span>Attendees</span><b>450</b></div>
    <div><span>Venue energy</span><b>Hybrid</b></div>
    <div><span>Travel mix</span><b>Mixed + flights</b></div>
    <div className="total"><span>Footprint</span><b>22.6 t CO₂e</b></div>
  </div>
);

export const MiniRecs: React.FC = () => (
  <div className="s-mini-recs" aria-hidden="true">
    {opportunities.map((o) => <div key={o.title}><span>{o.title}</span><small>{o.note}</small><em>{o.save}</em></div>)}
  </div>
);

export const BenchmarkCompare: React.FC = () => (
  <div className="s-compare" aria-hidden="true">
    <div className="you"><span>Your event</span><div className="s-bar"><i style={{ width: '50%' }} /></div><span>50</span></div>
    <div><span>Conference avg.</span><div className="s-bar"><i style={{ width: '62%' }} /></div><span>62</span></div>
    <div><span>Trade show avg.</span><div className="s-bar"><i style={{ width: '75%' }} /></div><span>75</span></div>
    <div><span>Best in class</span><div className="s-bar"><i style={{ width: '30%' }} /></div><span>&lt;30</span></div>
  </div>
);
