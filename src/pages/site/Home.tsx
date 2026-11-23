import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, Check, Sparkles, TrendingDown, ShieldCheck, Coins, LineChart, FolderKanban, Gauge,
  CalendarRange, Briefcase, Store, Landmark, Clock, CreditCard, Droplets, BadgeCheck,
} from 'lucide-react';
import { SiteLayout, CtaSection } from '@/components/site/SiteChrome';
import { DashboardMock, MiniForm, MiniRecs, CertificateMock, BenchmarkCompare } from '@/components/site/Mockups';

const sources = [
  { t: 'DESNZ / DEFRA' }, { t: 'Ember grid data', c: 'mono' }, { t: 'IPCC AR6' }, { t: 'ISO 20121', c: 'serif' },
  { t: 'Our World in Data' }, { t: 'Gold Standard', c: 'mono' }, { t: 'Verra VCS' }, { t: 'Poore & Nemecek', c: 'serif' },
];

const features = [
  { icon: Droplets, title: 'Carbon, water and waste together', text: 'EcobServe tracks all three, per event, per day and per attendee.' },
  { icon: Sparkles, title: 'AI recommendations', text: 'Personalised alternatives for your venue, menu and travel mix, with trade-offs explained.' },
  { icon: Coins, title: 'Cost & savings', text: 'ROI, payback period and potential tax incentives for every sustainable choice.' },
  { icon: LineChart, title: 'Benchmarks', text: 'Compare kg CO₂e per attendee with EcobServe reference bands, and with the median of EcobServe events once there is enough data.' },
  { icon: BadgeCheck, title: 'Green score certificates', text: 'Branded, shareable proof of progress for clients, sponsors and attendees.' },
  { icon: FolderKanban, title: 'Event portfolio', text: 'Every event in one place, so you can compare performance over time.' },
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
  { name: 'Impact Leader', price: 'R1,999', per: '/mo', text: 'For teams managing a portfolio of events.', points: ['Impact dashboard', 'Industry benchmarking', 'Unlimited team members'], cta: 'Choose Impact Leader' },
  { name: 'Enterprise', price: 'Custom', text: 'For organisations with reporting obligations.', points: ['API & integrations', 'Dedicated onboarding', 'SLA guarantees'], cta: 'Talk to sales', to: '/contact' },
];

const Home: React.FC = () => (
  <SiteLayout>
    {/* ---------------- Hero ---------------- */}
    <section className="s-hero">
      <div className="s-container">
        <div className="s-hero-copy">
          <Link to="/methodology" className="s-pill s-enter"><b>New</b>Detailed measurement: plan, measure and report <ArrowRight size={14} aria-hidden="true" /></Link>
          <h1 className="s-display s-enter d1">Every event leaves a footprint. <span className="s-serif s-grad">Make yours count.</span></h1>
          <p className="s-lede s-enter d2">EcobServe measures the carbon, water and waste of your events, shows you exactly where to cut, and turns the results into reports your clients and board will trust.</p>
          <div className="s-hero-cta s-enter d3">
            <Link to="/register" className="s-btn s-btn-ink">Measure your first event <ArrowRight aria-hidden="true" /></Link>
            <Link to="/product" className="s-btn s-btn-glass">See the product</Link>
          </div>
          <div className="s-hero-meta s-enter d4">
            <span><CreditCard aria-hidden="true" />Free to start, no card</span>
            <span><Clock aria-hidden="true" />Estimate before you book</span>
            <span><ShieldCheck aria-hidden="true" />Published emission factors</span>
          </div>
        </div>
        <div className="s-hero-stage">
          <div className="s-float one" aria-hidden="true"><i><TrendingDown /></i><span><b>−3.9 t CO₂e</b><small>Hybrid stream for overseas guests</small></span></div>
          <div className="s-float two" aria-hidden="true"><i><Gauge /></i><span><b>Green score 64 · Silver</b><small>Ready to share with sponsors</small></span></div>
          <DashboardMock />
        </div>
      </div>
    </section>

    {/* ---------------- Sources marquee ---------------- */}
    <section className="s-sources" aria-label="Methodology sources">
      <p>Built on published emission factors and standards</p>
      <div className="s-marquee">
        <ul>
          {[...sources, ...sources].map((s, i) => <li key={i} className={s.c} aria-hidden={i >= sources.length}>{s.t}</li>)}
        </ul>
      </div>
    </section>

    {/* ---------------- Journey ---------------- */}
    <section className="s-section">
      <div className="s-container">
        <div className="s-head-row" data-reveal>
          <div className="s-head">
            <span className="s-kicker">How it works</span>
            <h2 className="s-h2">From first guess to <span className="s-serif" style={{ color: 'var(--teal-700)' }}>final report</span>, in one flow.</h2>
          </div>
          <Link to="/how-it-works" className="s-link">See the full workflow <ArrowRight aria-hidden="true" /></Link>
        </div>
        <div className="s-journey" data-reveal>
          <Link to="/product#measure" className="s-step teal">
            <span className="s-num">01 / Measure <ArrowUpRight aria-hidden="true" /></span>
            <h3>Know your <span className="s-serif">numbers.</span></h3>
            <p>Answer plain questions about travel, venue, catering and materials. Get carbon, water and waste instantly.</p>
            <div className="s-step-visual"><MiniForm /></div>
          </Link>
          <Link to="/product#reduce" className="s-step mustard">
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

    {/* ---------------- Platform ---------------- */}
    <section className="s-section s-wash-teal">
      <div className="s-container s-platform">
        <div data-reveal>
          <span className="s-kicker">The platform</span>
          <h2 className="s-h2" style={{ marginTop: 18 }}>Everything a lower-impact event <span className="s-serif" style={{ color: 'var(--teal-700)' }}>needs.</span></h2>
          <p className="s-lede" style={{ marginTop: 18 }}>Built for event professionals, not carbon accountants. Clear inputs, clear outputs, clear next steps.</p>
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
            <div><span>03</span><div><b>Show your work</b><p>Every figure traces back to a published emission factor and a stated assumption.</p></div></div>
          </div>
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
          <h2 className="s-h2" style={{ marginTop: 18 }}>Numbers you can <span className="s-serif" style={{ color: 'var(--teal-700)' }}>stand behind.</span></h2>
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
    <section className="s-section s-wash-mustard">
      <div className="s-container">
        <div className="s-head-row" data-reveal>
          <div className="s-head">
            <span className="s-kicker">Pricing</span>
            <h2 className="s-h2">Start free. <span className="s-serif" style={{ color: 'var(--mustard-700)' }}>Grow when you're ready.</span></h2>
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
