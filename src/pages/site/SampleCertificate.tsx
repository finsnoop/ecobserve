import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Hash, Gauge, Layers, ShieldCheck, ScanLine, Palette } from 'lucide-react';
import { SiteLayout, PageHero, CtaSection } from '@/components/site/SiteChrome';
import { CertificateView, CertificateViewData } from '@/components/site/CertificateView';
import { categoryRows } from '@/components/site/Mockups';
import { FACTOR_SET } from '@shared/factors';

/* Illustrative sample of a measured certificate. The score is the data-quality score. */
const SAMPLE: CertificateViewData = {
  number: 'ESC-202610-7F3A9C21',
  issued: '20 October 2026',
  organisation: 'Sample Events Co.',
  eventName: 'Annual Partner Summit',
  meta: '450 attendees · Cape Town · 12–14 October 2026',
  score: 78,
  tier: 'Measured',
  metrics: [
    { label: 'Carbon', value: '22.6 t', sub: 'CO₂e · 50.2 kg per attendee', color: 'var(--carbon)' },
    { label: 'Water', value: '61,200 L', sub: '136 L per attendee', color: 'var(--water)' },
    { label: 'Waste', value: '0.9 t', sub: '2.0 kg per attendee', color: 'var(--waste)' },
  ],
  breakdown: categoryRows.map((r, i) => ({ label: r.label, share: r.t, color: ['var(--green-500)', 'var(--sand-500)', 'var(--olive-500)', 'var(--green-300)'][i] })),
  verifyUrl: 'ecobserve.com/verify/ESC-202610-7F3A9C21',
  measured: { factorSetVersion: FACTOR_SET.version, uncertaintyPct: 11 },
};

const notes = [
  { icon: Hash, t: 'Unique certificate number', d: 'Every certificate gets a reference that is stored with the event, so it can be looked up later.' },
  { icon: Gauge, t: 'Data quality', d: 'A 0–100 score for the share of the footprint built on primary data, with the uncertainty range.' },
  { icon: Layers, t: 'Carbon, water and waste', d: 'Totals plus per-attendee figures, so events of different sizes can be compared fairly.' },
  { icon: ScanLine, t: 'Category breakdown', d: 'Shows where the footprint came from: travel, catering, venue energy and materials.' },
  { icon: ShieldCheck, t: 'Verifiable', d: 'Anyone can check a certificate is genuine at ecobserve.com/verify using its number. Figures are recalculated by EcobServe, not typed in.' },
  { icon: Palette, t: 'Honest by design', d: 'Issued only from measured data. States the factor set used and that it is not a third-party audit. Printable A4 landscape PDF.' },
];

const SampleCertificate: React.FC = () => (
  <SiteLayout>
    <PageHero
      kicker="Sample certificate"
      title={<>Proof of progress, <span className="s-serif" style={{ color: 'var(--green-700)' }}>beautifully documented.</span></>}
      lede="This is what an EcobServe measured footprint certificate looks like for an illustrative event. Every figure on it comes from the event's calculation."
    />

    <section className="s-section tight" style={{ paddingTop: 0 }}>
      <div className="s-container">
        <div className="s-certdoc-stage" data-reveal><CertificateView data={SAMPLE} sample /></div>
      </div>
    </section>

    <section className="s-section tight">
      <div className="s-container s-platform">
        <div data-reveal>
          <span className="s-kicker">What's on it</span>
          <h2 className="s-h2" style={{ marginTop: 18 }}>Everything a stakeholder <span className="s-serif" style={{ color: 'var(--sand-700)' }}>needs to see.</span></h2>
          <p className="s-lede" style={{ marginTop: 18 }}>Certificates are included from the Planner plan upwards.</p>
          <div className="s-hero-cta">
            <Link to="/register" className="s-btn s-btn-ink">Create your first event <ArrowRight aria-hidden="true" /></Link>
            <Link to="/pricing" className="s-btn s-btn-glass">See plans</Link>
          </div>
        </div>
        <div className="s-rows">
          {notes.map(({ icon: Icon, t, d }, i) => (
            <article key={t} className="s-row" data-reveal data-d={String(i % 3)}>
              <i><Icon aria-hidden="true" /></i>
              <div><h3>{t}</h3><p>{d}</p></div>
            </article>
          ))}
        </div>
      </div>
    </section>

    <CtaSection />
  </SiteLayout>
);

export default SampleCertificate;
