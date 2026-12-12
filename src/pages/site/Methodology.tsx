import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, UtensilsCrossed, Plane, Package, Info } from 'lucide-react';
import { SiteLayout, PageHero, CtaSection } from '@/components/site/SiteChrome';
import { FACTOR_SET } from '@shared/factors';

/* Every figure on this page is read from the factor set the engine uses (backend/src/shared/factors.ts). */
const f = FACTOR_SET;
const v = (x: number, d = 3) => x.toLocaleString('en-GB', { maximumFractionDigits: d });

const categories = [
  {
    icon: Building2, title: 'Venue energy',
    text: "Metered or invoiced kWh multiplied by the grid factor of the event's country, plus generator fuel. Without a meter reading, floor area × hours × an EcobServe intensity assumption, flagged as an estimate.",
    formula: <><b>Venue</b> = kWh × country grid factor + litres × fuel factor</>,
    rows: [['Grid, South Africa', `${v(f.grid.ZA.value)} kg/kWh`], ['Grid, United Kingdom', `${v(f.grid.GB.value)} kg/kWh`], ['Grid, world average', `${v(f.grid.WORLD.value)} kg/kWh`], ['Diesel', `${v(f.fuel.diesel_litre.value)} kg/litre`]],
  },
  {
    icon: UtensilsCrossed, title: 'Food & drink',
    text: 'Meals served by menu type. Per-meal factors are one third of the daily diet emissions in Scarborough et al. (2023), which include drinks.',
    formula: <><b>Catering</b> = meals × per-meal factor</>,
    rows: [['Meat-heavy', `${v(f.meal.beef.value, 2)} kg/meal`], ['Mixed with meat', `${v(f.meal.other_meat.value, 2)} kg/meal`], ['Vegetarian', `${v(f.meal.vegetarian.value, 2)} kg/meal`], ['Vegan', `${v(f.meal.vegan.value, 2)} kg/meal`]],
  },
  {
    icon: Plane, title: 'Travel & accommodation',
    text: 'People × distance per mode (cars per vehicle-km, shared by occupancy). Flights include the high-altitude warming uplift. Hotel nights use the DESNZ factor for the country.',
    formula: <><b>Travel</b> = people × km × mode factor; <b>Hotels</b> = room-nights × country factor</>,
    rows: [['Long-haul economy flight', `${v(f.travel.flight_long_economy.value)} kg/pkm`], ['Coach', `${v(f.travel.coach.value)} kg/pkm`], ['National rail', `${v(f.travel.rail_national.value)} kg/pkm`], ['Hotel night, South Africa', `${v(f.hotel.ZA.value, 1)} kg`]],
  },
  {
    icon: Package, title: 'Materials, freight & waste',
    text: 'Kilograms of each material produced, tonne-km of freight, and kilograms of waste by treatment route, all with DESNZ 2025 factors.',
    formula: <><b>Materials</b> = kg × material factor; <b>Waste</b> = kg × treatment factor</>,
    rows: [['Paper (primary)', `${v(f.material.paper.value)} kg/kg`], ['Textiles (primary)', `${v(f.material.textile.value, 2)} kg/kg`], ['Food waste to landfill', `${v(f.waste.landfill_food.value)} kg/kg`], ['HGV freight', `${v(f.freight.hgv.value)} kg/tonne-km`]],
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
          <div className="s-output" data-reveal><i style={{ background: 'var(--water)' }} /><h3>Water</h3><div className="unit">litres</div><p>Metered or invoiced water use (m³), with the DESNZ factor for supply and treatment. Only shown when you enter it.</p></div>
          <div className="s-output" data-reveal><i style={{ background: 'var(--waste)' }} /><h3>Waste</h3><div className="unit">kg</div><p>Waste weighed or reported by your waste contractor, by stream and treatment route, with the share diverted from landfill.</p></div>
        </div>
      </div>
    </section>

    <section id="categories" className="s-section" style={{ scrollMarginTop: 80 }}>
      <div className="s-container">
        <div className="s-head" data-reveal>
          <span className="s-kicker">How it adds up</span>
          <h2 className="s-h2">Quantity × published factor. <span className="s-serif" style={{ color: 'var(--green-700)' }}>Every line shown.</span></h2>
          <p className="s-lede">Every result is the sum of your quantities multiplied by published emission factors (set {FACTOR_SET.version}, reviewed {FACTOR_SET.reviewedOn}). A sample of the factors is shown below; each report lists every factor it used with its source. The few EcobServe assumptions (car occupancy, venue intensity when no meter reading is entered, hours per day) are labelled as such and lower the data-quality score.</p>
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
      <div className="s-container">
        <div className="s-head" data-reveal>
          <span className="s-kicker">Benchmarks</span>
          <h2 className="s-h2">Compared with <span className="s-serif" style={{ color: 'var(--green-700)' }}>real events only.</span></h2>
          <p className="s-lede">Comparisons use the median per-attendee footprint of events calculated on EcobServe with this method, by event type, and only once there are enough of them. Until then we say there is not enough data rather than show an invented range. See <Link to="/benchmarks" className="s-link">Benchmarks</Link>.</p>
          <p className="s-body" style={{ marginTop: 18 }}>Published data shows how much travel matters: isla reports that UK events emit about two tonnes of CO₂e per person on average once all travel is included (<a href="https://www.pcma.org/new-sustainability-report-event-carbon-emissions/" target="_blank" rel="noopener" style={{ textDecoration: 'underline' }}>PCMA, 2025</a>). Measure travel properly before comparing.</p>
        </div>
      </div>
    </section>

    <section id="score" className="s-section" style={{ scrollMarginTop: 80 }}>
      <div className="s-container s-split">
        <div data-reveal>
          <span className="s-kicker">Data quality</span>
          <h2 className="s-h2" style={{ marginTop: 18 }}>A score for <span className="s-serif" style={{ color: 'var(--green-700)' }}>how solid the number is.</span></h2>
          <p className="s-lede" style={{ marginTop: 18 }}>Every result carries a 0–100 data-quality score: the share of the footprint built on primary data (meter readings, invoices, survey responses), with secondary data counting half and estimates counting zero. Certificates show this score; we do not grade events against invented bands.</p>
          <p className="s-body" style={{ marginTop: 16 }}>Each category also carries an uncertainty (±5% primary, ±15% secondary, ±30% estimate), combined into a range for the total.</p>
        </div>
        <div data-reveal>
          <div className="s-table-wrap">
            <table className="s-table">
              <thead><tr><th>Data type</th><th>Weight in score</th><th>Uncertainty</th></tr></thead>
              <tbody>
                <tr><td><b>Primary</b>: metered, invoiced, surveyed</td><td className="num">100%</td><td className="num">±5%</td></tr>
                <tr><td><b>Secondary</b>: supplier averages, partial survey</td><td className="num">50%</td><td className="num">±15%</td></tr>
                <tr><td><b>Estimate</b>: EcobServe assumption</td><td className="num">0%</td><td className="num">±30%</td></tr>
              </tbody>
            </table>
            <p className="s-table-note">Certificates are only issued from a Measure (actuals) calculation.</p>
          </div>
        </div>
      </div>
    </section>

    <section id="detailed" className="s-section s-wash-green" style={{ scrollMarginTop: 80 }}>
      <div className="s-container">
        <div className="s-head" data-reveal>
          <span className="s-kicker">Detailed measurement</span>
          <h2 className="s-h2">From bid estimate <span className="s-serif" style={{ color: 'var(--green-700)' }}>to measured result.</span></h2>
          <p className="s-lede">The same engine and factors are used at every stage, so the bid estimate, the plan and the measured result can be compared line by line.</p>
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
          <div className="s-source" data-reveal><h4>Food & materials</h4><ul><li>Scarborough et al. (2023), Nature Food: emissions of UK diets, used for per-meal factors</li><li>Carbon Trust (2021): video streaming</li><li>Factor set {FACTOR_SET.version}, reviewed {FACTOR_SET.reviewedOn}</li></ul></div>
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
