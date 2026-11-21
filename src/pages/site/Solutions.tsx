import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, CalendarRange, Briefcase, Store, Landmark } from 'lucide-react';
import { SiteLayout, PageHero, CtaSection } from '@/components/site/SiteChrome';
import { DashboardMock, BenchmarkCompare, RecommendationsMock } from '@/components/site/Mockups';

const solutions = [
  {
    id: 'planners', icon: CalendarRange, kicker: 'Planners & agencies',
    title: <>Win the brief. <span className="s-serif">Keep the client.</span></>,
    text: 'Clients increasingly ask how an event will meet their sustainability goals. Give them a credible answer in the proposal, and a report at the end.',
    pains: [
      ['The challenge', <><b>RFPs ask for sustainability plans</b> you have no time or data to produce.</>],
      ['With EcobServe', <><b>Estimate the footprint before you pitch</b> and show the options that bring it down.</>],
    ],
    checks: ['Footprint estimates for proposals', 'Branded certificates for every client', 'Portfolio view across all your events'],
    visual: <figure className="s-photo" style={{ margin: 0 }}><img src="/images/original-earth-festival.jpg" alt="An outdoor festival with stalls under trees and solar panels on the roofs" loading="lazy" /><figcaption><span><b>Festivals to boardrooms</b>One method for every format.</span></figcaption></figure>,
  },
  {
    id: 'corporate', icon: Briefcase, kicker: 'Corporate teams',
    title: <>Events, inside your <span className="s-serif">ESG reporting.</span></>,
    text: 'Offsites, launches and conferences are a real part of your Scope 3 footprint. Bring them into the same reporting rhythm as the rest of the business.',
    pains: [
      ['The challenge', <><b>Event emissions are a blind spot</b> in sustainability reports.</>],
      ['With EcobServe', <><b>Consistent, documented figures</b> for every event, ready for your ESG team.</>],
    ],
    checks: ['Impact dashboard across all events', 'Industry benchmarks per attendee', 'Roles and permissions for teams'],
    visual: <div className="s-visual teal"><DashboardMock /></div>,
  },
  {
    id: 'venues', icon: Store, kicker: 'Venues',
    title: <>Make sustainability <span className="s-serif">part of the offer.</span></>,
    text: 'Organisers compare venues on sustainability. Show them what hosting with you means for their footprint, and how you are improving it.',
    pains: [
      ['The challenge', <><b>Organisers ask questions</b> about energy, catering and waste you can't quantify.</>],
      ['With EcobServe', <><b>Clear figures for your spaces</b> and a story you can put in every proposal.</>],
    ],
    checks: ['Venue energy and catering scenarios', 'Recommendations ranked by impact', 'Shareable results for organisers'],
    visual: <figure className="s-photo" style={{ margin: 0 }}><img src="/images/luxury-sustainable-event.jpg" alt="A candlelit outdoor dinner set with seasonal, locally sourced dishes" loading="lazy" /><figcaption><span><b>Hospitality, measured</b>Menus and energy, made visible.</span></figcaption></figure>,
  },
  {
    id: 'associations', icon: Landmark, kicker: 'Associations & public sector',
    title: <>Targets across <span className="s-serif">a whole programme.</span></>,
    text: 'Annual congresses, regional meetings and member events add up. Set targets for the programme and track progress year on year.',
    pains: [
      ['The challenge', <><b>Every event is measured differently</b>, so progress is impossible to show.</>],
      ['With EcobServe', <><b>One methodology for every event</b>, benchmarked against published averages.</>],
    ],
    checks: ['Year-on-year comparison', 'Published benchmark comparisons', 'Enterprise onboarding and API'],
    visual: <div className="s-visual mustard"><div className="s-card"><p style={{ fontSize: 13, fontWeight: 600, marginBottom: 14 }}>kg CO₂e per attendee</p><BenchmarkCompare /></div><div style={{ marginTop: 12 }}><RecommendationsMock /></div></div>,
  },
];

const Solutions: React.FC = () => (
  <SiteLayout>
    <PageHero
      kicker="Solutions"
      title={<>Whatever your role in events, <span className="s-serif">lower impact starts here.</span></>}
      lede="EcobServe adapts to how you work, whether you plan events for clients, host them, or are responsible for the sustainability of an entire organisation."
    >
      <div className="s-hero-cta">
        {solutions.map(({ id, icon: Icon, kicker }) => (
          <a key={id} href={`#${id}`} className="s-btn s-btn-glass s-btn-sm"><Icon aria-hidden="true" style={{ width: 16, height: 16 }} />{kicker}</a>
        ))}
      </div>
    </PageHero>

    {solutions.map((s, i) => (
      <section key={s.id} id={s.id} className="s-section s-sol">
        <div className={`s-container s-split ${i % 2 ? 'rev' : ''}`}>
          <div data-reveal>
            <span className="s-kicker">{s.kicker}</span>
            <h2 className="s-h2" style={{ marginTop: 18 }}>{s.title}</h2>
            <p className="s-lede" style={{ marginTop: 18 }}>{s.text}</p>
            <div className="s-pains">
              {s.pains.map(([label, body]) => <div key={label as string}><small>{label}</small><p>{body}</p></div>)}
            </div>
            <ul className="s-checks" style={{ marginBottom: 28 }}>
              {s.checks.map((c) => <li key={c}><Check aria-hidden="true" />{c}</li>)}
            </ul>
            <Link to="/register" className="s-btn s-btn-ink">Get started <ArrowRight aria-hidden="true" /></Link>
          </div>
          <div data-reveal>{s.visual}</div>
        </div>
      </section>
    ))}

    <CtaSection title={<>Not sure which plan fits? <span className="s-serif">Let's talk.</span></>} text="Tell us about your events and we'll recommend the right setup for your team." />
  </SiteLayout>
);

export default Solutions;
