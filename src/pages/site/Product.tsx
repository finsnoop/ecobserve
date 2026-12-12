import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Check, ClipboardList, Droplets, Users, Gauge, Sparkles, Coins, Scale, ListOrdered,
  FileBarChart, BadgeCheck, Share2, FolderKanban, LineChart, Building2, Code2, Lock,
} from 'lucide-react';
import { SiteLayout, PageHero, CtaSection } from '@/components/site/SiteChrome';
import { CalculatorMock, RecommendationsMock, DashboardMock, CertificateMock } from '@/components/site/Mockups';

const blocks = [
  {
    id: 'measure', num: '01', kicker: 'Measure', title: <>Your footprint, <span className="s-serif" style={{ color: 'var(--green-700)' }}>in plain language.</span></>,
    text: 'A guided calculator turns everyday event details into carbon, water and waste figures, with no spreadsheets and no jargon.',
    points: [
      { icon: ClipboardList, t: 'Estimate, plan, measure', d: 'The same engine for the bid, the plan with targets and the measured result.' },
      { icon: Droplets, t: 'Beyond carbon', d: 'Water use and waste by treatment route alongside CO₂e, when you enter them.' },
      { icon: Users, t: 'Per-attendee metrics', d: 'Normalised figures you can compare across events of any size.' },
      { icon: Gauge, t: 'Data quality shown', d: 'A 0–100 data-quality score and an uncertainty range on every result.' },
    ],
    visual: <CalculatorMock />, tone: 'green',
  },
  {
    id: 'reduce', num: '02', kicker: 'Reduce', title: <>Know what to change <span className="s-serif" style={{ color: 'var(--green-700)' }}>first.</span></>,
    text: 'Each reduction lever reruns the calculation on your own figures, so the saving shown is what that change would do for this event.',
    points: [
      { icon: Sparkles, t: 'Levers from your data', d: 'Menu, travel mode, renewable electricity, paperless and waste diversion.' },
      { icon: ListOrdered, t: 'Ranked by impact', d: 'The largest savings rise to the top, so effort goes where it counts.' },
      { icon: Coins, t: 'Cost & savings', d: 'Value each reduction at your own carbon price and electricity tariff.' },
      { icon: Scale, t: 'Format optimiser', d: 'Compare in-person, hybrid and virtual formats side by side.' },
    ],
    visual: <RecommendationsMock />, tone: 'sand',
  },
  {
    id: 'report', num: '03', kicker: 'Report', title: <>Results your stakeholders <span className="s-serif" style={{ color: 'var(--green-700)' }}>can trust.</span></>,
    text: 'Dashboards, benchmarks and exportable reports bring every event into your sustainability reporting.',
    points: [
      { icon: FileBarChart, t: 'Impact dashboard', d: 'Carbon, water and waste trends across your whole portfolio.' },
      { icon: LineChart, t: 'Benchmarking', d: 'Compare per-attendee results with the median of EcobServe events of the same type.' },
      { icon: FolderKanban, t: 'Event portfolio', d: 'Save, revisit and compare every event over time.' },
      { icon: Building2, t: 'Built for teams', d: 'Organisations, roles and permissions for multi-user accounts.' },
    ],
    visual: <DashboardMock />, tone: 'green',
  },
  {
    id: 'prove', num: '04', kicker: 'Prove', title: <>Share the story, <span className="s-serif" style={{ color: 'var(--green-700)' }}>with evidence.</span></>,
    text: 'Measured footprint certificates make your results visible to clients, sponsors and attendees, and anyone can verify them.',
    points: [
      { icon: BadgeCheck, t: 'Measured footprint certificates', d: 'Issued from actual data, with data quality and uncertainty shown.' },
      { icon: Share2, t: 'Ready to share', d: 'Designed for proposals, sponsor packs and social media.' },
      { icon: Code2, t: 'API access', d: 'Pull results into your own systems (Enterprise).' },
      { icon: Lock, t: 'Secure by design', d: 'Two-factor authentication and role-based access control.' },
    ],
    visual: <CertificateMock />, tone: 'olive',
  },
];

const Product: React.FC = () => (
  <SiteLayout>
    <PageHero
      kicker="Product"
      title={<>One platform from first estimate to <span className="s-serif" style={{ color: 'var(--green-700)' }}>final report.</span></>}
      lede="Measure the footprint of any event, find the changes that matter most, and prove your progress, all without a sustainability consultant."
    >
      <div className="s-hero-cta">
        <Link to="/register" className="s-btn s-btn-ink">Start free <ArrowRight aria-hidden="true" /></Link>
        <Link to="/pricing" className="s-btn s-btn-glass">See plans</Link>
      </div>
    </PageHero>

    <nav className="s-subnav" aria-label="Product sections">
      <div className="s-subnav-inner">
        {blocks.map((b) => <a key={b.id} href={`#${b.id}`}><span>{b.num}</span>{b.kicker}</a>)}
      </div>
    </nav>

    {blocks.map((b, i) => (
      <section key={b.id} id={b.id} className="s-section s-feature-block">
        <div className={`s-container s-split ${i % 2 ? 'rev' : ''}`}>
          <div data-reveal>
            <span className="s-kicker">{b.num} / {b.kicker}</span>
            <h2 className="s-h2" style={{ marginTop: 18 }}>{b.title}</h2>
            <p className="s-lede" style={{ marginTop: 18 }}>{b.text}</p>
            <div className="s-points">
              {b.points.map(({ icon: Icon, t, d }) => (
                <div key={t}><b><Icon aria-hidden="true" />{t}</b><p>{d}</p></div>
              ))}
            </div>
            {b.id === 'prove' && <Link to="/sample-certificate" className="s-link" style={{ marginTop: 28 }}>View a sample certificate <ArrowRight aria-hidden="true" /></Link>}
          </div>
          <div className={`s-visual ${b.tone}`} data-reveal>{b.visual}</div>
        </div>
      </section>
    ))}

    <section className="s-section s-wash-olive">
      <div className="s-container">
        <div className="s-head center" data-reveal>
          <span className="s-kicker">Plans</span>
          <h2 className="s-h2">Pick the depth you need.</h2>
          <p className="s-lede">Explorer includes the calculator with published factors. Planner adds saved events, Measure with actual data and certificates. Impact Leader adds client workspaces, exports and the reporting pack.</p>
        </div>
        <div className="s-table-wrap" data-reveal>
          <table className="s-table">
            <thead><tr><th>Capability</th><th>Explorer</th><th>Planner</th><th>Impact Leader</th><th>Enterprise</th></tr></thead>
            <tbody>
              {[
                ['Footprint calculator', 1, 1, 1, 1],
                ['Reduction levers from your own figures', 1, 1, 1, 1],
                ['Cost & savings at your carbon price and tariff', 0, 1, 1, 1],
                ['AI recommendations (labelled as suggestions; report figures come from the calculation engine)', 0, 1, 1, 1],
                ['Detailed measurement, travel survey, Eventbrite import, bid pack PDF', 0, 1, 1, 1],
                ['Measured footprint certificates', 0, 1, 1, 1],
                ['Impact dashboard & benchmarks', 0, 0, 1, 1],
                ['Client workspaces and read-only share links', 0, 0, 1, 1],
                ['Reporting pack (Excel) and client report (PDF)', 0, 0, 1, 1],
                ['ISO 20121 workspace and evidence pack', 0, 0, 1, 1],
                ['Unlimited team members', 0, 0, 1, 1],
                ['API & dedicated onboarding', 0, 0, 0, 1],
              ].map(([label, ...tiers]) => (
                <tr key={label as string}>
                  <td>{label}</td>
                  {tiers.map((on, j) => <td key={j}>{on ? <Check size={18} color="var(--green-700)" aria-label="Included" /> : <span style={{ color: 'var(--soft)' }} aria-label="Not included">—</span>}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="s-lede" style={{ textAlign: 'center', maxWidth: 720, margin: '24px auto 0' }}>
          The Excel reporting pack and the client report PDF come with Impact Leader, alongside client workspaces, exports and the ISO 20121 workspace.
          Planner includes detailed measurement, the bid pack PDF and the certificate.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 40 }}>
          <Link to="/pricing" className="s-btn s-btn-ink">View pricing <ArrowRight aria-hidden="true" /></Link>
        </div>
      </div>
    </section>

    <CtaSection />
  </SiteLayout>
);

export default Product;
