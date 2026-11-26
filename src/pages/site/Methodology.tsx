import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, UtensilsCrossed, Plane, Package, Info } from 'lucide-react';
import { SiteLayout, PageHero, CtaSection } from '@/components/site/SiteChrome';

/* Content mirrors CALCULATOR_METHODOLOGY.md. Update both together. */
const categories = [
  {
    icon: Building2, title: 'Venue energy',
    text: 'Daily venue emissions scale with venue type, audience size and the energy source powering the space.',
    formula: <><b>Venue</b> = base factor × size multiplier × days × energy factor</>,
    rows: [['Indoor venue (base)', '150 kg/day'], ['Outdoor venue (base)', '50 kg/day'], ['Renewable power', '0.15×'], ['On-site solar', '0.10×']],
  },
  {
    icon: UtensilsCrossed, title: 'Food & beverage',
    text: 'Per-guest factors for menu style and beverage service, grounded in protein-level food lifecycle data.',
    formula: <><b>F&B</b> = guests × (meal factor + beverage factor)</>,
    rows: [['Vegan menu', '1.5 kg/guest'], ['Mixed menu', '4.5 kg/guest'], ['Meat-heavy menu', '7.0 kg/guest'], ['Standard beverages', '1.5 kg/guest']],
  },
  {
    icon: Plane, title: 'Attendee travel',
    text: 'Passenger-kilometres by transport mode, with a reduction applied when shared shuttles are provided.',
    formula: <><b>Travel</b> = attendees × avg. distance × mode factor × shuttle factor</>,
    rows: [['Bus / train', '0.05 kg/pkm'], ['Car (petrol)', '0.21 kg/pkm'], ['Domestic flight', '0.255 kg/pkm'], ['Shuttle provided', '0.6×']],
  },
  {
    icon: Package, title: 'Materials & waste',
    text: 'Printed materials, decorations and swag, offset by digital alternatives such as an event app.',
    formula: <><b>Materials</b> = print × guests/10 + decor + swag − digital</>,
    rows: [['Standard print (per 10 guests)', '15 kg'], ['Standard decorations', '30 kg'], ['Swag bags', '+2 kg/guest'], ['Full digital app', '−0.5 kg/guest']],
  },
];

const Methodology: React.FC = () => (
  <SiteLayout>
    <PageHero
      kicker="Methodology"
      title={<>Transparent maths. <span className="s-serif">No black boxes.</span></>}
      lede="Every EcobServe figure comes from a documented formula, a published emission factor and an explicit assumption. Here's exactly how we calculate an event's footprint."
    >
      <div className="s-hero-cta">
        <a href="#categories" className="s-btn s-btn-ink">See the formulas <ArrowRight aria-hidden="true" /></a>
        <a href="#sources" className="s-btn s-btn-glass">Data sources</a>
      </div>
    </PageHero>

    <section className="s-section s-wash-green">
      <div className="s-container">
        <div className="s-head" data-reveal>
          <span className="s-kicker">What we measure</span>
          <h2 className="s-h2">Three outputs, <span className="s-serif" style={{ color: 'var(--green-700)' }}>one picture.</span></h2>
        </div>
        <div className="s-outputs">
          <div className="s-output" data-reveal><i style={{ background: 'var(--carbon)' }} /><h3>Carbon</h3><div className="unit">kg CO₂e</div><p>Greenhouse gas emissions across venue, food & beverage, travel and materials, expressed as CO₂ equivalent using IPCC AR6 global warming potentials.</p></div>
          <div className="s-output" data-reveal><i style={{ background: 'var(--water)' }} /><h3>Water</h3><div className="unit">litres</div><p>A per-guest base for catering, cleaning and facilities, plus water embedded in venue energy and materials production.</p></div>
          <div className="s-output" data-reveal><i style={{ background: 'var(--waste)' }} /><h3>Waste</h3><div className="unit">kg</div><p>Food waste, packaging and disposables per guest, plus swag and decoration waste that leaves the venue.</p></div>
        </div>
      </div>
    </section>

    <section id="categories" className="s-section" style={{ scrollMarginTop: 80 }}>
      <div className="s-container">
        <div className="s-head" data-reveal>
          <span className="s-kicker">Quick estimate</span>
          <h2 className="s-h2">Four categories. <span className="s-serif" style={{ color: 'var(--green-700)' }}>Every factor shown.</span></h2>
          <p className="s-lede">The free quick estimate adds up the four categories below. Its factors are simplified EcobServe default assumptions, not values from a published source. Detailed measurement (below) uses published emission factors.</p>
        </div>
        <div className="s-cats">
          {categories.map(({ icon: Icon, title, text, formula, rows }) => (
            <article key={title} className="s-cat" data-reveal>
              <header><i><Icon aria-hidden="true" /></i><h3>{title}</h3></header>
              <div><p>{text}</p><div className="s-formula">{formula}</div></div>
              <dl>{rows.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}</dl>
            </article>
          ))}
        </div>
      </div>
    </section>

    <section className="s-section s-wash-olive">
      <div className="s-container s-split">
        <div data-reveal>
          <span className="s-kicker">Benchmarks</span>
          <h2 className="s-h2" style={{ marginTop: 18 }}>How does your event <span className="s-serif" style={{ color: 'var(--green-700)' }}>compare?</span></h2>
          <p className="s-lede" style={{ marginTop: 18 }}>Per-attendee results are compared with EcobServe reference bands. These bands were set by EcobServe for scoring and are not a published industry dataset. Once enough events are measured, comparisons use the median of EcobServe events of the same type instead.</p>
          <p className="s-body" style={{ marginTop: 18 }}>Published data shows how much travel matters: isla reports that UK events emit about two tonnes of CO₂e per person on average once all travel is included (<a href="https://www.pcma.org/new-sustainability-report-event-carbon-emissions/" target="_blank" rel="noopener" style={{ textDecoration: 'underline' }}>PCMA, 2025</a>), far above these bands. Measure travel properly before comparing.</p>
        </div>
        <div className="s-table-wrap" data-reveal>
          <table className="s-table">
            <thead><tr><th>Event type</th><th>Reference typical</th><th>Reference low</th><th>Reference high</th></tr></thead>
            <tbody>
              <tr><td>Indoor conference</td><td className="num">45–62.5</td><td className="num best">&lt; 30</td><td className="num">&gt; 100</td></tr>
              <tr><td>Trade show / expo</td><td className="num">55–75</td><td className="num best">&lt; 35</td><td className="num">&gt; 120</td></tr>
              <tr><td>Corporate meeting</td><td className="num">35–50</td><td className="num best">&lt; 25</td><td className="num">&gt; 75</td></tr>
              <tr><td>Outdoor festival</td><td className="num">30–50</td><td className="num best">&lt; 20</td><td className="num">&gt; 80</td></tr>
              <tr><td>Virtual event</td><td className="num">0.5–2</td><td className="num best">&lt; 0.5</td><td className="num">&gt; 5</td></tr>
            </tbody>
          </table>
          <p className="s-table-note">kg CO₂e per attendee. EcobServe reference bands (not an industry dataset). Platform medians: <a href="/benchmarks" style={{ textDecoration: 'underline' }}>Benchmarks</a>.</p>
        </div>
      </div>
    </section>

    <section id="score" className="s-section" style={{ scrollMarginTop: 80 }}>
      <div className="s-container s-split">
        <div data-reveal>
          <span className="s-kicker">Green score</span>
          <h2 className="s-h2" style={{ marginTop: 18 }}>A score that means <span className="s-serif" style={{ color: 'var(--green-700)' }}>something.</span></h2>
          <p className="s-lede" style={{ marginTop: 18 }}>The 0–100 green score compares your event's carbon per attendee with EcobServe's reference bands for its type: indoor conference, outdoor event or virtual.</p>
          <p className="s-body" style={{ marginTop: 16 }}>The reference low value scores 90, the reference typical value scores 60, and the reference high value scores 20, with straight-line steps in between. Every saved result is recalculated by EcobServe from your inputs, so the score on a certificate always matches the method.</p>
        </div>
        <div data-reveal>
          <div className="s-table-wrap">
            <table className="s-table">
              <thead><tr><th>Tier</th><th>Score</th><th>What it means</th></tr></thead>
              <tbody>
                <tr><td><b>Platinum</b></td><td className="num">90–100</td><td>At or below the reference low value</td></tr>
                <tr><td><b>Gold</b></td><td className="num">75–89</td><td>Well below the reference typical value</td></tr>
                <tr><td><b>Silver</b></td><td className="num">60–74</td><td>At or below the reference typical value</td></tr>
                <tr><td><b>Bronze</b></td><td className="num">0–59</td><td>Above the reference typical value</td></tr>
              </tbody>
            </table>
            <p className="s-table-note">Example: an indoor conference at 50.2 kg CO₂e per attendee scores 64 (Silver).</p>
          </div>
        </div>
      </div>
    </section>

    <section id="detailed" className="s-section s-wash-green" style={{ scrollMarginTop: 80 }}>
      <div className="s-container">
        <div className="s-head" data-reveal>
          <span className="s-kicker">Detailed measurement</span>
          <h2 className="s-h2">From bid estimate <span className="s-serif" style={{ color: 'var(--green-700)' }}>to measured result.</span></h2>
          <p className="s-lede">The quick calculator above gives a first estimate. On paid plans, each event can then be planned and measured in more detail.</p>
        </div>
        <div className="s-sources-grid">
          <div className="s-source" data-reveal><h4>Nine categories</h4><ul><li>Venue energy (kWh × the country's grid factor, plus generator fuel)</li><li>Travel (per mode and distance, from an anonymous attendee survey)</li><li>Accommodation (room-nights by country)</li><li>Food & drink, materials and stands, freight, waste, water, streaming</li></ul></div>
          <div className="s-source" data-reveal><h4>Three stages</h4><ul><li><b>Estimate</b> for the bid</li><li><b>Plan</b> with targets per category</li><li><b>Measure</b> with actual data from suppliers and attendees</li><li>Plan vs actual, category by category</li></ul></div>
          <div className="s-source" data-reveal><h4>Honest numbers</h4><ul><li>Every line shows quantity × factor and the factor's source</li><li>A data-quality score and an uncertainty range on every result</li><li>Unmeasured categories shown as "not measured", never zero</li><li>Scope 1, 2 and 3 mapping following the GHG Protocol</li></ul></div>
        </div>
      </div>
    </section>

    <section id="sources" className="s-section" style={{ scrollMarginTop: 80 }}>
      <div className="s-container">
        <div className="s-head" data-reveal>
          <span className="s-kicker">Data sources</span>
          <h2 className="s-h2">Built on <span className="s-serif" style={{ color: 'var(--green-700)' }}>published research.</span></h2>
        </div>
        <div className="s-sources-grid">
          <div className="s-source" data-reveal><h4>Emission factors</h4><ul><li>UK DESNZ GHG conversion factors 2025: fuels, travel, hotels, materials, freight, waste, water</li><li>Ember and Energy Institute via Our World in Data: grid electricity for 212 countries</li><li>IPCC AR6 global warming potentials (GWP100)</li></ul></div>
          <div className="s-source" data-reveal><h4>Food & materials</h4><ul><li>Scarborough et al. (2023), Nature Food: emissions of UK diets, used for per-meal factors</li><li>Carbon Trust (2021): video streaming</li><li>Factor set 2026.2, reviewed 21 Nov 2026</li></ul></div>
          <div className="s-source" data-reveal><h4>Standards</h4><ul><li>GHG Protocol scope definitions</li><li>Net Zero Carbon Events measurement categories</li><li>ISO 20121:2024 reporting items</li><li>Verra and Gold Standard registries (for future credit retirement)</li></ul></div>
        </div>
        <div className="s-note" style={{ marginTop: 24 }} data-reveal>
          <Info aria-hidden="true" />
          <div>
            <b>Estimates, clearly labelled</b>
            <p>EcobServe produces planning-grade estimates based on the inputs you provide and average emission factors. They are designed for decision-making and reporting, not as a substitute for a third-party verified carbon audit. Questions about our approach? <Link to="/contact" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>Talk to us.</Link></p>
          </div>
        </div>
      </div>
    </section>

    <CtaSection title={<>See the method <span className="s-serif">applied to your event.</span></>} />
  </SiteLayout>
);

export default Methodology;
