import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, Check, TrendingDown, ShieldCheck, Coins, LineChart, Gauge,
  CalendarRange, Briefcase, Store, Landmark, CreditCard, BadgeCheck, Trophy, FileSpreadsheet, FileText,
  ClipboardCheck, Users, Link2, MonitorPlay, Target, Layers, KeyRound, Globe2, Send,
} from 'lucide-react';
import { SiteLayout, CtaSection } from '@/components/site/SiteChrome';
import { DashboardMock, MiniForm, MiniRecs, CertificateMock, BenchmarkCompare } from '@/components/site/Mockups';

const sources = [
  { t: 'GHG Protocol' }, { t: 'ISO 20121:2024', c: 'serif' }, { t: 'EFRAG VSME', c: 'mono' }, { t: 'DESNZ 2025 factors' },
  { t: 'Ember grid data', c: 'mono' }, { t: 'IPCC AR6' }, { t: 'Our World in Data', c: 'serif' }, { t: 'Scarborough et al. 2023' },
];

/** What a customer gets, each backed by a shipped feature. */
const outcomes = [
  { icon: Trophy, tone: 'green', title: 'Win more briefs', text: 'Put a footprint estimate and reduction targets into your proposal. The bid pack PDF (Planner and above) is built from your estimate in one click.' },
  { icon: ClipboardCheck, tone: 'olive', title: "Answer your client's ESG questions", text: 'Corporate clients need event emissions for their Scope 3 reporting. Hand them a GHG Protocol, VSME and ISO 20121 reporting pack (Impact Leader).' },
  { icon: Coins, tone: 'sand', title: 'Cut carbon and cost together', text: 'Recommendations ranked by impact, with cost, payback and South African tax incentives (Sections 12B and 12L) for each change.' },
  { icon: Send, tone: 'green', title: 'Real data, without the chasing', text: 'Attendees answer an anonymous travel survey. Venues and caterers send their figures through secure links. Eventbrite answers import directly (Planner and above).' },
];

const deliverables = [
  { icon: FileText, title: 'Client report', format: 'PDF · Impact Leader', text: 'A clear summary of the footprint, the biggest sources and what changed, ready to send.' },
  { icon: FileSpreadsheet, title: 'Reporting pack', format: 'Excel · Impact Leader', text: 'GHG Protocol scopes, VSME and ISO 20121 tables, with every emission factor and its source.' },
  { icon: Target, title: 'Bid pack', format: 'PDF · Planner', text: 'Estimate and targets per category for proposals, before anything is booked.' },
  { icon: Link2, title: 'Client share link', format: 'Read-only · Impact Leader', text: 'Clients see their events and results without needing an account.' },
  { icon: BadgeCheck, title: 'Verifiable certificate', format: 'Online check · Planner', text: 'Each certificate has a number anyone can check on the EcobServe verify page.' },
  { icon: MonitorPlay, title: 'Live venue screen', format: 'On site · Planner', text: 'Show travel-survey answers and the travel footprint so far on a screen at the venue.' },
];

const features = [
  { icon: Layers, title: 'Nine categories, one method', text: 'Energy, travel, accommodation, food, materials, freight, waste, water and digital, with a data-quality score and uncertainty range.' },
  { icon: Target, title: 'Estimate, plan, measure', text: 'Start with a bid estimate, set targets in the plan, then compare plan with actual once the event is over.' },
  { icon: Users, title: 'Client workspaces', text: 'Group events by client, export their results and share a read-only link.' },
  { icon: ShieldCheck, title: 'ISO 20121 workspace', text: 'Keep the policy, issues, objectives and audit records a certification body asks for, and export the evidence pack.' },
  { icon: LineChart, title: 'Benchmarks', text: 'Compare kg CO₂e per attendee with EcobServe reference bands, and with the median of EcobServe events once there is enough data.' },
  { icon: KeyRound, title: 'Enterprise ready', text: 'Single sign-on with OpenID Connect, API keys, and data export in CSV and Excel.' },
];

const audiences = [
  { id: 'planners', icon: CalendarRange, title: 'Planners & agencies', text: 'Win briefs with a credible sustainability story, then report back to every client.' },
  { id: 'corporate', icon: Briefcase, title: 'Corporate teams', text: 'Bring offsites, launches and conferences into your ESG and Scope 3 reporting.' },
  { id: 'venues', icon: Store, title: 'Venues', text: 'Show organisers the footprint of hosting with you, and how you are improving it.' },
  { id: 'associations', icon: Landmark, title: 'Associations', text: 'Set targets across a programme of events and track progress year on year.' },
];

const plans = [
  { name: 'Explorer', price: 'Free', text: 'Measure your first event end to end.', points: ['Footprint calculator', 'Basic recommendations', 'Simple green score'], cta: 'Start free', to: '/register' },
  { name: 'Planner', price: 'R499', per: '/mo', tag: 'Recommended', text: 'For planners running events every quarter.', points: ['6 events per year', 'Cost & savings with ROI', 'AI recommendations', 'Green score certificates'], cta: 'Choose Planner', feature: true },
  { name: 'Impact Leader', price: 'R1,999', per: '/mo', text: 'For teams managing a portfolio of events.', points: ['Impact dashboard', 'Benchmarking', 'Unlimited team members'], cta: 'Choose Impact Leader' },
  { name: 'Enterprise', price: 'Custom', text: 'For organisations with reporting obligations.', points: ['API & integrations', 'Dedicated onboarding', 'Uptime SLA by contract'], cta: 'Talk to sales', to: '/contact' },
];

const Home: React.FC = () => (
  <SiteLayout>
    {/* ---------------- Hero ---------------- */}
    <section className="s-hero s-hero-v2">
      <div className="s-container s-hero-grid">
        <div className="s-hero-copy">
          <span className="s-kicker s-enter">Event sustainability platform</span>
          <h1 className="s-display s-enter d1">Measure the footprint of your events, <span className="s-serif s-grad">with numbers clients can check.</span></h1>
          <p className="s-lede s-enter d2">EcobServe measures the footprint of every event from real attendee and supplier data, shows you where to cut, and produces the reports your clients and auditors ask for. Detailed measurement uses published emission factors, each listed with its source. The free quick estimate uses documented EcobServe assumptions.</p>
          <div className="s-hero-cta s-enter d3">
            <Link to="/register" className="s-btn s-btn-ink">Start free <ArrowRight aria-hidden="true" /></Link>
            <Link to="/contact" className="s-btn s-btn-glass">Talk to us</Link>
          </div>
          <div className="s-hero-meta s-enter d4">
            <span><CreditCard aria-hidden="true" />Free to start, no card</span>
            <span><Globe2 aria-hidden="true" />Grid factors for all 54 African countries</span>
            <span><ShieldCheck aria-hidden="true" />Published factors in detailed measurement</span>
          </div>
        </div>
        <div className="s-hero-stage">
          <div className="s-float one" aria-hidden="true"><i><TrendingDown /></i><span><b>−3.9 t CO₂e</b><small>Hybrid stream for overseas guests</small></span></div>
          <div className="s-float two" aria-hidden="true"><i><Gauge /></i><span><b>Data quality 92 / 100</b><small>Measured from real data</small></span></div>
          <DashboardMock />
        </div>
      </div>
    </section>

    {/* ---------------- Sources marquee ---------------- */}
    <section className="s-sources" aria-label="Methodology sources">
      <p>Reports structured for recognised standards, calculated with published factors</p>
      <div className="s-marquee">
        <ul>
          {[...sources, ...sources].map((s, i) => <li key={i} className={s.c} aria-hidden={i >= sources.length}>{s.t}</li>)}
        </ul>
      </div>
    </section>

    {/* ---------------- Outcomes ---------------- */}
    <section className="s-section">
      <div className="s-container">
        <div className="s-head" data-reveal>
          <span className="s-kicker">Why teams use EcobServe</span>
          <h2 className="s-h2">Sustainability that helps you <span className="s-serif" style={{ color: 'var(--green-700)' }}>win and keep clients.</span></h2>
          <p className="s-lede">Clients, sponsors and venues increasingly ask what an event emits and what you are doing about it. EcobServe gives you a defensible answer, and a plan to improve it.</p>
        </div>
        <div className="s-outcomes" data-reveal>
          {outcomes.map(({ icon: Icon, tone, title, text }) => (
            <article key={title} className={`s-outcome ${tone}`}>
              <i><Icon aria-hidden="true" /></i>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>

    {/* ---------------- Journey ---------------- */}
    <section className="s-section">
      <div className="s-container">
        <div className="s-head-row" data-reveal>
          <div className="s-head">
            <span className="s-kicker">How it works</span>
            <h2 className="s-h2">From first guess to <span className="s-serif" style={{ color: 'var(--green-700)' }}>final report</span>, in one flow.</h2>
          </div>
          <Link to="/how-it-works" className="s-link">See the full workflow <ArrowRight aria-hidden="true" /></Link>
        </div>
        <div className="s-journey" data-reveal>
          <Link to="/product#measure" className="s-step green">
            <span className="s-num">01 / Measure <ArrowUpRight aria-hidden="true" /></span>
            <h3>Know your <span className="s-serif">numbers.</span></h3>
            <p>Answer plain questions about travel, venue, catering and materials. Get carbon, water and waste instantly.</p>
            <div className="s-step-visual"><MiniForm /></div>
          </Link>
          <Link to="/product#reduce" className="s-step sand">
            <span className="s-num">02 / Reduce <ArrowUpRight aria-hidden="true" /></span>
            <h3>Find the <span className="s-serif">levers.</span></h3>
            <p>Ranked recommendations show what to change first, how much it saves, and what it costs.</p>
            <div className="s-step-visual"><MiniRecs /></div>
          </Link>
          <Link to="/product#report" className="s-step olive">
            <span className="s-num">03 / Report <ArrowUpRight aria-hidden="true" /></span>
            <h3>Prove the <span className="s-serif">progress.</span></h3>
            <p>Share branded certificates and reports with clients, sponsors and your sustainability team.</p>
            <div className="s-step-visual"><CertificateMock compact /></div>
          </Link>
        </div>
      </div>
    </section>

    {/* ---------------- Deliverables ---------------- */}
    <section className="s-section s-wash-olive">
      <div className="s-container">
        <div className="s-head-row" data-reveal>
          <div className="s-head">
            <span className="s-kicker">What you deliver</span>
            <h2 className="s-h2">Everything your client asks for, <span className="s-serif" style={{ color: 'var(--olive-700)' }}>ready to send.</span></h2>
          </div>
          <Link to="/sample-certificate" className="s-link">See a sample certificate <ArrowRight aria-hidden="true" /></Link>
        </div>
        <div className="s-deliver" data-reveal>
          {deliverables.map(({ icon: Icon, title, format, text }) => (
            <article key={title}>
              <header><i><Icon aria-hidden="true" /></i><span>{format}</span></header>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>

    {/* ---------------- Platform ---------------- */}
    <section className="s-section s-wash-green">
      <div className="s-container s-platform">
        <div data-reveal>
          <span className="s-kicker">The platform</span>
          <h2 className="s-h2" style={{ marginTop: 18 }}>Built for event professionals, <span className="s-serif" style={{ color: 'var(--green-700)' }}>not carbon accountants.</span></h2>
          <p className="s-lede" style={{ marginTop: 18 }}>Plain questions in, auditable numbers out. Start with an estimate in minutes and add real data as it arrives.</p>
          <div className="s-stats" aria-label="Illustrative event results">
            <div><small><i style={{ background: 'var(--carbon)' }} />Carbon</small><strong>22.6 t</strong><em>CO₂e</em></div>
            <div><small><i style={{ background: 'var(--water)' }} />Water</small><strong>61.2k</strong><em>litres</em></div>
            <div><small><i style={{ background: 'var(--waste)' }} />Waste</small><strong>0.9 t</strong><em>to landfill</em></div>
          </div>
          <p className="s-body" style={{ fontSize: 13, marginTop: 14 }}>Illustrative 3-day, 450-person conference.</p>
        </div>
        <div className="s-rows">
          {features.map(({ icon: Icon, title, text }, i) => (
            <article key={title} className="s-row" data-reveal data-d={String(i % 3)}>
              <i><Icon aria-hidden="true" /></i>
              <div><h3>{title}</h3><p>{text}</p></div>
            </article>
          ))}
        </div>
      </div>
    </section>

    {/* ---------------- Statement ---------------- */}
    <section className="s-section">
      <div className="s-container s-statement">
        <figure className="s-photo" data-reveal>
          <img src="/images/luxury-sustainable-event.jpg" alt="Guests at a candlelit outdoor dinner with locally sourced, plant-forward dishes" loading="lazy" />
          <figcaption><b>Decide early.</b><span>The biggest savings happen in planning.</span></figcaption>
        </figure>
        <div data-reveal>
          <span className="s-kicker">Why EcobServe</span>
          <p className="s-quote" style={{ marginTop: 20 }}>An event's footprint is set months before the doors open. <span className="s-serif s-grad">We put the numbers in front of you while you can still change them.</span></p>
          <div className="s-statement-list">
            <div><span>01</span><div><b>Plan with numbers, not guesses</b><p>Estimate before you book, then refine as details firm up.</p></div></div>
            <div><span>02</span><div><b>Focus on what moves the needle</b><p>Travel, catering and venue energy are ranked by impact, so effort goes where it counts.</p></div></div>
            <div><span>03</span><div><b>Show your work</b><p>Every figure shows its factor and its assumption. Detailed measurement lists the published source for each one.</p></div></div>
          </div>
        </div>
      </div>
    </section>

    {/* ---------------- Africa ---------------- */}
    <section className="s-section s-africa-wrap">
      <div className="s-container">
        <div className="s-africa" data-reveal>
          <div>
            <span className="s-kicker">Built for African events first</span>
            <h2 className="s-h2" style={{ marginTop: 16 }}>Local numbers, <span className="s-serif" style={{ color: 'var(--sand-300)' }}>local currency.</span></h2>
          </div>
          <ul>
            <li><Globe2 aria-hidden="true" /><div><b>Country grid factors</b><span>Electricity factors for all 54 African countries, so a Nairobi event is not calculated like a London one.</span></div></li>
            <li><CreditCard aria-hidden="true" /><div><b>ZAR pricing, Paystack payments</b><span>Pay locally, without foreign-currency cards.</span></div></li>
            <li><Landmark aria-hidden="true" /><div><b>South African tax incentives</b><span>Sections 12B and 12L shown next to the changes they apply to, with their sources.</span></div></li>
          </ul>
        </div>
      </div>
    </section>

    {/* ---------------- Audiences ---------------- */}
    <section className="s-section s-wash-olive">
      <div className="s-container">
        <div className="s-head-row" data-reveal>
          <div className="s-head">
            <span className="s-kicker">Solutions</span>
            <h2 className="s-h2">Built for the people who <span className="s-serif" style={{ color: 'var(--olive-700)' }}>make events happen.</span></h2>
          </div>
          <Link to="/solutions" className="s-link">All solutions <ArrowRight aria-hidden="true" /></Link>
        </div>
        <div className="s-aud" data-reveal>
          {audiences.map(({ id, icon: Icon, title, text }, i) => (
            <Link key={id} to={`/solutions#${id}`}>
              <span className="s-aud-num">0{i + 1}</span>
              <Icon aria-hidden="true" />
              <h3>{title}</h3>
              <p>{text}</p>
              <span className="s-link">Learn more <ArrowRight aria-hidden="true" /></span>
            </Link>
          ))}
        </div>
      </div>
    </section>

    {/* ---------------- Methodology ---------------- */}
    <section className="s-section">
      <div className="s-container s-split">
        <div data-reveal>
          <span className="s-kicker">Methodology</span>
          <h2 className="s-h2" style={{ marginTop: 18 }}>Numbers you can <span className="s-serif" style={{ color: 'var(--green-700)' }}>stand behind.</span></h2>
          <p className="s-lede" style={{ marginTop: 18 }}>Greenwashing starts with fuzzy maths. Ours is documented: published emission factors, explicit assumptions and benchmarks you can check.</p>
          <ul className="s-checks">
            <li><Check aria-hidden="true" />Detailed measurement uses DESNZ 2025 factors and grid data for 212 countries</li>
            <li><Check aria-hidden="true" />Food factors from peer-reviewed research (Scarborough et al., Nature Food 2023)</li>
            <li><Check aria-hidden="true" />Reporting pack with ISO 20121:2024 reporting items</li>
          </ul>
          <Link to="/methodology" className="s-btn s-btn-ink">Read the methodology <ArrowRight aria-hidden="true" /></Link>
        </div>
        <div data-reveal>
          <div className="s-table-wrap">
            <table className="s-table">
              <thead><tr><th>Event type</th><th>Reference typical</th><th>Reference low</th></tr></thead>
              <tbody>
                <tr><td>Indoor conference</td><td className="num">45–62.5</td><td className="num best">&lt; 30</td></tr>
                <tr><td>Trade show / expo</td><td className="num">55–75</td><td className="num best">&lt; 35</td></tr>
                <tr><td>Corporate meeting</td><td className="num">35–50</td><td className="num best">&lt; 25</td></tr>
                <tr><td>Outdoor festival</td><td className="num">30–50</td><td className="num best">&lt; 20</td></tr>
                <tr><td>Virtual event</td><td className="num">0.5–2</td><td className="num best">&lt; 0.5</td></tr>
              </tbody>
            </table>
            <p className="s-table-note" dangerouslySetInnerHTML={{ __html: 'kg CO₂e per attendee. EcobServe reference bands, set by EcobServe for scoring; not a published industry dataset. For context, isla reports that UK events emit about two tonnes per person on average once all travel is included (<a href="https://www.pcma.org/new-sustainability-report-event-carbon-emissions/" target="_blank" rel="noopener">PCMA, 2025</a>).' }} />
          </div>
          <div style={{ marginTop: 28, padding: '0 6px' }}><BenchmarkCompare /></div>
        </div>
      </div>
    </section>

    {/* ---------------- Pricing ---------------- */}
    <section className="s-section s-wash-sand">
      <div className="s-container">
        <div className="s-head-row" data-reveal>
          <div className="s-head">
            <span className="s-kicker">Pricing</span>
            <h2 className="s-h2">Start free. <span className="s-serif" style={{ color: 'var(--sand-700)' }}>Grow when you're ready.</span></h2>
          </div>
          <Link to="/pricing" className="s-link">Compare all features <ArrowRight aria-hidden="true" /></Link>
        </div>
        <div className="s-plans" data-reveal>
          {plans.map((p) => (
            <article key={p.name} className={`s-plan ${p.feature ? 'feature' : ''}`}>
              <header><h3>{p.name}</h3>{p.tag && <span className="s-plan-tag">{p.tag}</span>}</header>
              <p>{p.text}</p>
              <div className="price">{p.price}{p.per && <small>{p.per}</small>}</div>
              <ul>{p.points.map((pt) => <li key={pt}><Check aria-hidden="true" />{pt}</li>)}</ul>
              <Link to={p.to || '/pricing'} className={`s-btn ${p.feature ? 's-btn-ink' : 's-btn-glass'}`}>{p.cta}</Link>
            </article>
          ))}
        </div>
      </div>
    </section>

    <CtaSection />
  </SiteLayout>
);

export default Home;
