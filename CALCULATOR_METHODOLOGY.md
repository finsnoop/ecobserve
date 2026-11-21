# EcobServe Calculator Methodology & Mathematical Formulas

**Version:** 3.0  
**Last Updated:** November 21, 2026  
**Author:** EcobServe Engineering Team  

---

## Table of Contents
0. [Detailed Methodology v2 (Estimate / Plan / Measure)](#0-detailed-methodology-v2)
1. [Event Footprint Calculator](#1-event-footprint-calculator)
2. [Cost & Savings Calculator](#2-cost--savings-calculator)
3. [Industry Standards & Data Sources](#3-industry-standards--data-sources)
4. [Regional Pricing Models](#4-regional-pricing-models)
5. [Sustainability Scoring Algorithms](#5-sustainability-scoring-algorithms)
6. [Tax Incentive Calculations (South Africa)](#6-tax-incentive-calculations-south-africa)

---

## 0. Detailed Methodology v2

The detailed engine is used for the Estimate, Plan and Measure modes, survey-based travel, supplier data and the reporting pack. The quick calculator in section 1 is still used for the free one-page estimate.

- **Code:** `backend/src/shared/footprint-v2.ts`. One implementation serves both the server (which saves and certifies results) and the browser (live preview).
- **Factors:** `backend/src/shared/factors.ts`, in versioned sets. Every saved result stores the engine version and the factor-set version, so it can always be reproduced.
- **Tests:** `backend/tests/footprint-v2.test.ts`, which includes a hand-checked worked example (§0.9).

### 0.1 Boundaries and alignment

- **Categories.** Nine, following the Net Zero Carbon Events (NZCE) measurement methodology: venue energy, travel, accommodation, food & drink, materials (including stands and merchandise), freight & logistics, waste, water, and digital/streaming.
- **Unmeasured categories** are reported as *not measured*, never as zero. Coverage is shown as "n of 9".
- **Scopes.** Each line is mapped to a GHG Protocol scope from the **organiser's** point of view:
  - Fuels at a venue the organiser operates count as Scope 1.
  - Electricity at a venue the organiser operates counts as Scope 2, reported both location-based and market-based.
  - Everything else is Scope 3. Purchased goods & services (catering, materials, water, digital, and venue energy at third-party venues) is Category 1. Upstream transport (freight) is Category 4. Waste is Category 5. Staff travel and hotels are Category 6. Attendee travel and hotels are reported as "other", because the GHG Protocol gives no event-specific category for them.
- **The client's view.** For the client buying the event, the whole total is Scope 3 Category 1.
- **Modes:**
  - **Estimate:** pre-bid, mostly defaults.
  - **Plan:** forecast, against which targets are set.
  - **Measure:** actual data after the event.

  Plan and Measure can be compared category by category.

### 0.2 Venue energy

```
Electricity_kg = kWh × Grid_factor(country)                       (location-based)
Market_kg      = kWh × Grid_factor × (1 − certified_renewable_share)   (only with certificate evidence)
Fallback kWh   = floor_area_m² × hours_per_day × days × intensity  (data quality = estimate)
               intensity default: indoor/hybrid 0.08, outdoor 0.01 kWh/m²/h
Fuels_kg       = litres or kWh × fuel factor (diesel 2.70 kg/L, petrol 2.35 kg/L, LPG 1.56 kg/L, gas 0.183 kg/kWh)
```

Grid factors are set per country. For example, South Africa (Eskom) is 0.95 kg/kWh, Kenya 0.09 and the UK 0.207. Countries without a specific factor use the world average (0.48) and the report shows a warning. A renewable share entered **without** certificate evidence is ignored.

### 0.3 Travel

```
Public transport and flights:  kg = people × one_way_km × (2 if return) × factor (kg per passenger-km)
Cars and motorbikes:           kg = (people ÷ occupancy) × km × factor (kg per vehicle-km); occupancy default 1.5
Electric cars:                 kg = vehicle-km × 0.18 kWh/km × Grid_factor(event country)
```

- **Flights.** Factors are split by length (domestic, short-haul, long-haul) and by cabin class. By default they include the extra warming effect of high-altitude emissions, as DESNZ factors do. Organisers can switch this off; the figure without it is the with-effect value ÷ 1.9.
- **Survey data.** Anonymous attendee responses are grouped by mode and scaled to full attendance (attendees ÷ responses). The response rate is printed on the report.
- **Travel data quality:**
  - Response rate ≥ 50% → *primary*
  - Response rate below 50% → *secondary*
  - No survey → *estimate*

### 0.4 Accommodation

```
kg = room-nights × hotel factor(country)     e.g. ZA 44.4, UK 10.4, US 16.1 kg per room-night; global 20.6
```

### 0.5 Food & drink

```
kg = Σ meals by type × per-meal factor  (beef 7.0, other meat 3.0, fish 2.5, vegetarian 1.7, vegan 1.1, snack 0.5)
   + Σ drinks by type × per-serving factor (hot 0.15, soft 0.2, alcoholic 0.6, bottled water 0.15)
```

### 0.6 Materials, freight, waste, water, digital

```
Materials kg = (kg of material ÷ expected uses) × material factor   (reusable stands are allocated over their uses)
Freight kg   = tonnes × km × mode factor (HGV 0.107, van 0.60, rail 0.028, sea 0.016, air 1.13 kg/tonne-km)
Waste kg     = Σ kg by treatment × factor (landfill 0.467, food to landfill 0.627, recycling 0.021, compost 0.009, donation 0)
Diversion %  = kg not sent to landfill ÷ total kg
Water kg     = m³ × 0.421 (supply 0.149 + treatment 0.272)
Digital kg   = viewer-hours × 0.055
```

### 0.7 Data quality and uncertainty

Each category is tagged with a data-quality level. The tag is either chosen by the user or set automatically: metered or invoiced data is *primary*, supplier averages are *secondary*, and defaults are *estimate*.

```
Data quality score  = Σ(kg × weight) ÷ total kg × 100     weight: primary 1, secondary 0.5, estimate 0
Uncertainty (kg)    = √ Σ (category kg × u)²               u: primary 5%, secondary 15%, estimate 30%
Reported range      = total ± uncertainty
```

### 0.8 Green score in v2

The published benchmarks (§3.2) cover venue, food, travel and materials. To keep the comparison like-for-like, the v2 green score uses only those four categories (energy, travel, catering and materials) per attendee, on the same piecewise curve as §5.1. The full total and the "n of 9" coverage are always shown next to the score.

### 0.9 Worked example (also a unit test)

A 2-day, 200-person conference in Johannesburg, Measure mode:

| Line | Calculation | kg CO₂e |
|---|---|---|
| Electricity | 5,000 kWh × 0.95 | 4,750.00 |
| Generator diesel | 200 L × 2.70 | 540.00 |
| Car travel | 150 people ÷ 1.5 = 100 cars × 60 km × 0.16391 | 983.46 |
| Domestic flights | 50 × 2,600 km × 0.27258 | 35,435.40 |
| Hotels | 100 room-nights × 44.4 | 4,440.00 |
| Meals | 400 vegetarian × 1.7 + 200 other meat × 3.0 | 1,280.00 |
| Hot drinks | 400 × 0.15 | 60.00 |
| Waste | 100 kg landfill + 50 kg recycling + 50 kg compost | 48.20 |
| Water | 20 m³ × 0.421 | 8.42 |
| **Total** | | **47,545.48** (237.7 kg per attendee) |

### 0.10 Factor sources and review status

Factor set **2026.1** draws on:

- UK DESNZ/DEFRA GHG conversion factors (2024)
- Ember yearly electricity data (2023)
- The Eskom integrated report
- Poore & Nemecek (2018) and Scarborough et al. (2023) for food
- The Cornell Hotel Sustainability Benchmarking index
- The Carbon Trust (2021) for streaming

**Status: pending source review.** The values were transcribed as approximations and must be checked against each source spreadsheet before results are published externally (production plan OPS-01). Until then, reports say "pending source review". After the review, set `reviewed: true` in `factors.ts` and release the set as 2026.2.

### 0.11 Limitations

- Scope 3 of the event's supply chain beyond the listed categories (for example the embodied carbon of AV equipment) is not included.
- Per-meal food factors are averages and do not reflect specific recipes.
- Hotel factors are national averages, not property-specific figures.
- Survey scaling assumes that non-respondents travelled like respondents.
- Results are planning-grade estimates and are **not third-party verified**.

---

## 1. Event Footprint Calculator

### 1.1 Overview
The Event Footprint Calculator estimates the environmental impact of events across four categories: **Venue**, **Food & Beverage (F&B)**, **Transport**, and **Materials**. All calculations return metrics in **kg CO₂e** (carbon dioxide equivalent), **liters of water**, and **kg of waste**.

---

### 1.2 Venue Carbon Emissions

**Formula:**
```
Venue CO₂ = Base_Venue_Factor × Size_Multiplier × Duration_Days × Energy_Source_Factor
```

**Factors (kg CO₂e per day):**
- **Base Venue Type:**
  - `indoor`: 150 kg CO₂e
  - `outdoor`: 50 kg CO₂e
  - `hybrid`: 100 kg CO₂e
  - `virtual`: 10 kg CO₂e

- **Size Multipliers:**
  - `small` (< 50 people): 0.5×
  - `medium` (50-200 people): 1.0×
  - `large` (200-500 people): 2.0×
  - `extra-large` (500+ people): 3.5×

- **Energy Source Factors:**
  - `grid` (coal/natural gas): 1.0×
  - `hybrid_energy` (50% renewable): 0.5×
  - `renewable` (certified green power): 0.15×
  - `solar` (on-site solar panels): 0.1×

**Data Source:**  
- **DEFRA (UK Department for Environment, Food & Rural Affairs)** 2025 Emission Factors
- **EPA (U.S. Environmental Protection Agency)** Commercial Building Energy Consumption Survey (CBECS)
- **Eskom South Africa** grid emission factor: **0.95 kg CO₂e per kWh** (coal-dominated grid)

**Example Calculation:**
```
Indoor medium venue, 2 days, grid power:
= 150 × 1.0 × 2 × 1.0 = 300 kg CO₂e
```

---

### 1.3 Food & Beverage (F&B) Carbon Emissions

**Formula:**
```
F&B CO₂ = Guests × (Meal_Type_Factor + Beverage_Factor)
```

**Meal Type Factors (kg CO₂e per person):**
- `vegan`: 1.5 kg CO₂e per person
- `vegetarian`: 2.5 kg CO₂e per person
- `mixed` (50% meat, 50% plant-based): 4.5 kg CO₂e per person
- `meat_heavy` (beef/lamb dominant): 7.0 kg CO₂e per person

**Beverage Factors (kg CO₂e per person):**
- `water_only`: 0.2 kg CO₂e
- `standard` (coffee, tea, soft drinks): 1.5 kg CO₂e
- `premium` (specialty beverages): 3.0 kg CO₂e
- `alcohol_heavy` (full bar service): 5.0 kg CO₂e

**Data Source:**  
- **World Resources Institute (WRI)** - Protein Scorecard (2024)
- **Our World in Data** - Environmental Impacts of Food Production
- **Carbon Trust** Food & Drink Carbon Footprinting Standard
- Studies show:
  - **Beef**: 60 kg CO₂e per kg protein
  - **Lamb**: 24 kg CO₂e per kg protein
  - **Poultry**: 6 kg CO₂e per kg protein
  - **Legumes/Tofu**: 2 kg CO₂e per kg protein

**Example Calculation:**
```
100 guests, mixed menu, standard beverages:
= 100 × (4.5 + 1.5) = 600 kg CO₂e
```

---

### 1.4 Transport Carbon Emissions

**Formula:**
```
Transport CO₂ = Attendees × Avg_Distance_km × Transport_Mode_Factor × Shuttle_Reduction
```

**Transport Mode Factors (kg CO₂e per passenger-km):**
- `public` (bus/train): 0.05 kg CO₂e/km
- `mixed` (50% car, 50% public): 0.15 kg CO₂e/km
- `car` (solo driving, petrol): 0.21 kg CO₂e/km
- `flight` (domestic average): 0.255 kg CO₂e/km

**Shuttle Service Reduction:**
- If shuttle provided: **0.6×** (40% reduction via shared transport)
- No shuttle: **1.0×**

**Data Source:**
- **UK DEFRA GHG Conversion Factors 2025**
- **EPA Greenhouse Gas Equivalencies Calculator**
- **International Energy Agency (IEA)** Transport CO₂ Emissions Database

**Example Calculation:**
```
100 attendees, 25 km average distance, mixed transport, no shuttle:
= 100 × 25 × 0.15 × 1.0 = 375 kg CO₂e
```

---

### 1.5 Materials & Waste Carbon Emissions

**Formula:**
```
Materials CO₂ = (Printed_Materials_Factor × (Guests/10)) + Decorations_Factor + Swag_Bags_Impact - Digital_Alternatives_Reduction
```

**Printed Materials Factors (kg CO₂e per 10 guests):**
- `none`: 0 kg CO₂e
- `minimal` (digital-first, minimal signage): 5 kg CO₂e
- `standard` (programs, badges, signage): 15 kg CO₂e
- `premium` (full print packages, booklets): 30 kg CO₂e

**Decorations Factors (kg CO₂e total):**
- `none`: 0 kg CO₂e
- `minimal` (plants, reusable items): 10 kg CO₂e
- `standard` (mixed decor): 30 kg CO₂e
- `elaborate` (extensive custom decor): 60 kg CO₂e

**Swag Bags:**
- With swag bags: **+2 kg CO₂e per guest**
- No swag bags: 0 kg CO₂e

**Digital Alternatives Bonus:**
- Full digital event app: **-0.5 kg CO₂e per guest**

**Data Source:**
- **Paper Task Force** - Life Cycle Analysis of Paper Production
- **EPA WARM Model** (Waste Reduction Model) - Material carbon intensities
- **European Paper Industry** - Carbon footprint data (2024)

**Example Calculation:**
```
100 guests, standard materials, standard decorations, with swag bags, no digital alternatives:
= (15 × 10) + 30 + (100 × 2) - 0 = 150 + 30 + 200 = 380 kg CO₂e
```

---

### 1.6 Water Consumption Estimation

**Formula:**
```
Water (liters) = (Guests × 80) + (Venue_CO₂ × 2) + (Materials_CO₂ × 5)
```

**Breakdown:**
- **Per Guest Base**: 80 liters (catering prep, cleaning, restrooms)
- **Venue Energy Water**: 2 liters per kg CO₂ (cooling, HVAC condensation)
- **Materials Production Water**: 5 liters per kg CO₂ (paper/textile manufacturing)

**Data Source:**
- **Water Footprint Network** - Product Water Footprints Database
- **FAO (Food and Agriculture Organization)** - Water use in food production
- Paper production: ~10 liters per kg of paper

---

### 1.7 Waste Generation Estimation

**Formula:**
```
Waste (kg) = (Guests × 1.5) + (Swag_Bags × Guests × 0.3) + (Decorations_Factor × 0.5)
```

**Breakdown:**
- **Per Guest Base**: 1.5 kg (food waste, packaging, disposables)
- **Swag Bag Waste**: 0.3 kg per guest (packaging, unwanted items)
- **Decoration Waste**: 50% of decoration carbon becomes physical waste

**Data Source:**
- **EPA Municipal Solid Waste Data** - Event waste characterization studies
- Average event: 2-3 kg waste per attendee (pre-sustainability measures)

---

### 1.8 Sustainability Score (Green Score)

**Formula (benchmark-based, per attendee):**
```
Per_Attendee = Total_CO₂ / max(guests, travelling attendees, 1)

Benchmarks (kg CO₂e per attendee, see §3.2):
  Indoor / hybrid venue → conference: best-in-class 30, average 53.75 (45–62.5), poor 100
  Outdoor venue         → festival:   best-in-class 20, average 40 (30–50),     poor 80
  Virtual               → virtual:    best-in-class 0.5, average 1.25 (0.5–2),  poor 5

Green_Score (piecewise linear, rounded, clamped 0–100):
  0                    → 100
  ≤ best-in-class      → 100 → 90
  ≤ reference typical  → 90  → 60
  ≤ poor               → 60  → 20
  > poor               → 20 × poor / Per_Attendee   (decays towards 0)
```

The previous formula (`100 − Total_CO₂ / (Attendees × 20 kg) × 100`) treated 20 kg per attendee as the
worst case, so any event at or above that level, including every conference at the published industry
average of 45–62.5 kg, scored 0. It was replaced in November 2026.

Implemented in `src/lib/carbonData.ts` (`computeGreenScore`) and mirrored in
`backend/src/utils/footprint.ts`, which recomputes every saved result on the server.

**Tiers (used in the app, reports and certificates):**
- **Platinum (90–100)**: best in class for this type of event
- **Gold (75–89)**: well below the EcobServe reference typical value
- **Silver (60–74)**: at or below the EcobServe reference typical value
- **Bronze (0–59)**: above the EcobServe reference typical value, with clear room to improve

**Industry Benchmarks (kg CO₂e per attendee):**
- **Indoor Conference** (EcobServe reference typical): 45-62.5 kg CO₂e
- **Outdoor Festival** (EcobServe reference typical): 30-50 kg CO₂e
- **Virtual Event**: 0.5-2 kg CO₂e
- **Best-in-class Sustainable Event**: < 30 kg CO₂e per attendee

**Data Source:**
- **ISO 20121** - Event Sustainability Management System Standard
- **GMIC (Green Meeting Industry Council)** - Carbon benchmarking studies

---

### 1.9 Carbon Offset Cost Calculation

**Formula:**
```
Offset Cost = (Total_CO₂_kg / 1000) × Carbon_Credit_Price_per_Tonne
```

**Carbon Credit Pricing (2026 market rates):**
- **Voluntary Market Average**: $25 USD per tonne CO₂e
- **Gold Standard Certified**: $35 USD per tonne CO₂e
- **VCS (Verified Carbon Standard)**: $30 USD per tonne CO₂e
- **Premium Projects** (co-benefits): $50 USD per tonne CO₂e
- **South Africa Projects**: R180-250 per tonne (ZAR)

**Data Source:**
- **Ecosystem Marketplace** - State of Voluntary Carbon Markets Report 2025
- **Carbon Credit Capital** - Market pricing database
- **South African National Carbon Registry**

**Example Calculation:**
```
Event total: 1,650 kg CO₂e
Using Gold Standard credits at $35/tonne:
= (1,650 / 1000) × 35 = 1.65 × 35 = $57.75 USD
```

---

### 1.10 Per-Attendee and Per-Day Metrics

**Per-Attendee Carbon:**
```
Carbon per Attendee = Total_CO₂_kg / Number_of_Attendees
```

**Per-Day Carbon:**
```
Carbon per Day = Total_CO₂_kg / Event_Duration_Days
```

**Comparison to Industry Average:**
```
Percentage vs Industry = ((Your_Carbon_per_Attendee - Industry_Avg) / Industry_Avg) × 100
```

**Potential Improvement:**
```
Potential Reduction = Industry_Avg - Your_Carbon_per_Attendee (if negative, you're above average)
```

---

## 2. Cost & Savings Calculator

### 2.1 Overview
The Cost & Savings Calculator compares **traditional event costs** vs. **sustainable event costs**, calculating potential savings, ROI, and financial incentives. All calculations are region-specific with local currency support.

---

### 2.2 Sustainability Implementation Levels

Before calculating savings, the system applies a **Sustainability Multiplier** based on how comprehensively sustainable practices are implemented:

```
Actual_Savings = Max_Potential_Savings × Sustainability_Multiplier × Category_Scale_Factor
```

**Sustainability Levels:**
- `basic` (0.4× multiplier): First steps, minimal changes
- `moderate` (0.7× multiplier): Standard sustainable event practices
- `advanced` (0.9× multiplier): Deep integration of sustainability
- `comprehensive` (1.0× multiplier): Industry-leading implementation

**Data Source:**
- **GMIC (Green Meeting Industry Council)** - Implementation maturity models

---

### 2.3 Category-Specific Maximum Savings Potential

**VENUE SAVINGS:**
- **Base efficiency improvements**: 15%
- **Renewable energy** (long-term): 25%
- **Smart building tech** (IoT sensors, automated HVAC): 12%
- **Local sourcing** (reduced logistics): 8%

**ENERGY SAVINGS:**
- **LED lighting** (vs. incandescent): 35%
- **Smart HVAC controls**: 25%
- **Renewable energy procurement**: 40%
- **Off-peak scheduling**: 15%
- **Natural lighting** (daylight harvesting): 20%

**CATERING SAVINGS:**
- **Plant-based meals** (vs. meat-heavy): 35%
- **Vegetarian options**: 25%
- **Local & seasonal sourcing**: 20%
- **Portion optimization**: 18%
- **Plated vs. buffet service**: 12%

**TRANSPORT SAVINGS:**
- **Public transit incentives**: 45%
- **Shared shuttle services**: 30%
- **Hybrid/virtual attendance**: 60%
- **Carbon offset programs**: 15%
- **EV fleet utilization**: 25%

**MATERIALS SAVINGS:**
- **Full digital transformation**: 85%
- **Minimal printing**: 55%
- **Recycled paper**: 20%
- **Reusable signage**: 40%
- **Eliminate swag bags**: 70%

**WASTE SAVINGS:**
- **Zero waste program**: 75%
- **Composting**: 50%
- **Comprehensive recycling**: 35%
- **Donation programs**: 25%
- **Reusable serviceware**: 45%

**Data Source:**
- **McKinsey Sustainability Practice** - Event Industry Cost Studies
- **US Green Building Council (USGBC)** - LEED ROI Analysis
- **Carbon Trust** - Event Sustainability Business Case Reports

---

### 2.4 Venue Cost Savings Formula

```
Venue_Savings = Venue_Cost × Venue_Reduction_Factor × Sustainability_Multiplier
```

**Venue_Reduction_Factor Calculation:**
```
Base = 0.15 (15% base efficiency)
+ If renewable/solar energy: +0.25
+ If outdoor venue: +0.08 (local sourcing bonus)

Venue_Reduction_Factor = min(Base_Total × Sustainability_Multiplier, 0.40)
```

*Capped at 40% maximum savings to remain realistic.*

**Example:**
```
Venue Cost: R10,000
Energy: Renewable
Sustainability Level: Moderate (0.7×)

Reduction = (0.15 + 0.25) × 0.7 = 0.28 (28%)
Savings = R10,000 × 0.28 = R2,800
```

---

### 2.5 Energy Cost Savings Formula

```
Energy_Savings = Energy_Cost × Energy_Reduction_Factor × Sustainability_Multiplier
```

**Energy_Reduction_Factor Calculation:**
```
Base LED savings (scaled by cost per attendee):
  - If energy_cost/attendees > 15: 0.35 (35%)
  - If energy_cost/attendees > 8: 0.21 (21%)
  - Otherwise: 0.105 (10.5%)

+ If renewable energy: +0.40
+ If solar energy: +0.32 (0.40 × 0.8)
+ If large/arena venue: +0.25 (smart HVAC bonus)

Energy_Reduction_Factor = min(Total × Sustainability_Multiplier, 0.65)
```

*Capped at 65% maximum.*

**Example:**
```
Energy Cost: R3,000
Attendees: 100 → R30 per attendee (high)
Renewable: Yes
Venue: Large
Sustainability: Advanced (0.9×)

Base = 0.35 (high cost per attendee)
+ 0.40 (renewable)
+ 0.25 (large venue HVAC)
= 1.00 → Capped before multiplier

Reduction = min(1.00 × 0.9, 0.65) = 0.65 (65%)
Savings = R3,000 × 0.65 = R1,950
```

---

### 2.6 Catering Cost Savings Formula

```
Catering_Savings = Catering_Cost × Catering_Reduction_Factor × Sustainability_Multiplier × Cost_Scale_Factor
```

**Catering_Reduction_Factor Calculation:**
```
Base = 0
+ If vegan meals: +0.35
+ If vegetarian meals: +0.25
+ If local sourcing enabled: +0.20
+ Base portion optimization: +0.09 (assumed 50% implementation)

Cost_Scale_Factor = min(Catering_Cost_per_Person / 50, 1.5)
  → Higher per-person costs = more savings potential
  → Baseline: $50/person

Catering_Reduction_Factor = min(Total × Sustainability_Multiplier × Cost_Scale_Factor, 0.45)
```

*Capped at 45% maximum.*

**Example:**
```
Catering Cost: R15,000
Attendees: 100 → R150 per person (high-end)
Meal Type: Vegetarian
Local Sourcing: Yes
Sustainability: Moderate (0.7×)

Base = 0.25 (vegetarian) + 0.20 (local) + 0.09 (portion) = 0.54
Cost_Scale = min(150/50, 1.5) = 1.5
Reduction = min(0.54 × 0.7 × 1.5, 0.45) = min(0.567, 0.45) = 0.45 (45%)

Savings = R15,000 × 0.45 = R6,750
```

---

### 2.7 Transport Cost Savings Formula

```
Transport_Savings = Transport_Cost × Transport_Reduction_Factor × Sustainability_Multiplier × Distance_Multiplier
```

**Transport_Reduction_Factor:**
```
Base = 0
+ If public transit: +0.45
+ If carpool mode: +0.36 (0.45 × 0.8)
+ If shuttle service: +0.30

Distance_Multiplier = min(Avg_Distance_km / 100, 1.3)
  → Longer distances = more potential savings

Transport_Reduction_Factor = min(Total × Sustainability_Multiplier × Distance_Multiplier, 0.55)
```

**Example:**
```
Transport Cost: R5,000
Mode: Public transit
Shuttle: Yes
Avg Distance: 75 km
Sustainability: Moderate (0.7×)

Base = 0.45 (public) + 0.30 (shuttle) = 0.75
Distance_Multiplier = min(75/100, 1.3) = 0.75
Reduction = min(0.75 × 0.7 × 0.75, 0.55) = min(0.394, 0.55) = 0.394 (39.4%)

Savings = R5,000 × 0.394 = R1,970
```

---

### 2.8 Materials Cost Savings Formula

```
Materials_Savings = Materials_Cost × Materials_Reduction_Factor × Sustainability_Multiplier × Cost_Scale_Factor
```

**Materials_Reduction_Factor:**
```
Base = 0
+ If digital alternatives: +0.85
+ If minimal printing: +0.55
+ If moderate printing: +0.275 (0.55 × 0.5)
+ If no swag bags: +0.49 (0.70 × 0.7)

Cost_Scale_Factor = min(Materials_Cost_per_Person / 20, 1.4)
  → Baseline: $20/person

Materials_Reduction_Factor = min(Total × Sustainability_Multiplier × Cost_Scale_Factor, 0.80)
```

**Example:**
```
Materials Cost: R4,000
Attendees: 100 → R40 per person
Digital Alternatives: Yes
Swag Bags: No
Sustainability: Advanced (0.9×)

Base = 0.85 (digital) + 0.49 (no swag) = 1.34
Cost_Scale = min(40/20, 1.4) = 1.4
Reduction = min(1.34 × 0.9 × 1.4, 0.80) = min(1.69, 0.80) = 0.80 (80%)

Savings = R4,000 × 0.80 = R3,200
```

---

### 2.9 Waste Disposal Cost Savings Formula

```
Waste_Savings = Waste_Cost × Waste_Reduction_Factor × Sustainability_Multiplier × Cost_Scale_Factor
```

**Waste_Reduction_Factor:**
```
Base = 0.175 (35% recycling × 0.5 assumed implementation)
+ If digital + no swag: +0.45 (0.75 zero waste × 0.6)
+ If vegan/vegetarian: +0.20 (0.50 composting × 0.4)

Cost_Scale_Factor = min(Waste_Cost_per_Person / 5, 1.5)
  → Baseline: $5/person

Waste_Reduction_Factor = min(Total × Sustainability_Multiplier × Cost_Scale_Factor, 0.70)
```

**Example:**
```
Waste Cost: R1,000
Attendees: 100 → R10 per person
Digital + No Swag: Yes
Meals: Vegan
Sustainability: Comprehensive (1.0×)

Base = 0.175 + 0.45 + 0.20 = 0.825
Cost_Scale = min(10/5, 1.5) = 1.5
Reduction = min(0.825 × 1.0 × 1.5, 0.70) = min(1.238, 0.70) = 0.70 (70%)

Savings = R1,000 × 0.70 = R700
```

---

### 2.10 Total Economic Benefit Calculation

The total economic benefit includes **direct cost savings** plus **environmental value** plus **brand & risk value**:

```
Total_Economic_Benefit = Direct_Savings + Carbon_Value + Water_Value + Waste_Value + Brand_Value + Risk_Value
```

**Direct Savings:**
```
Direct_Savings = Venue_Savings + Energy_Savings + Catering_Savings + Transport_Savings + Materials_Savings + Waste_Savings
```

**Environmental Value Calculations:**

```
Carbon_Value_Saved = Carbon_kg_Reduced × (Market_Price + Social_Cost_of_Carbon)
  Where:
    - Market_Price = Regional carbon price (e.g., ZAR 0.308/kg for SA, 2026)
    - Social_Cost_of_Carbon = $51/tonne = $0.051/kg (EPA 2024 estimate)

Water_Value_Saved = Water_Liters_Reduced × Regional_Water_Cost
  → ZA: R0.072/liter
  → US: $0.004/liter

Waste_Value_Saved = Waste_kg_Reduced × Regional_Waste_Disposal_Cost
  → ZA: R2.16/kg
  → US: $0.12/kg
```

**Brand Value Impact:**
```
Brand_Value = Total_Traditional_Cost × 0.03 × (Green_Score / 100)
  → 3% of event costs as brand value
  → Scaled by sustainability performance (Green Score)

Data Source: Nielsen 2023 study showing 66% of consumers willing to pay more for sustainable brands
```

**Risk Mitigation Value:**
```
Risk_Value = Total_Traditional_Cost × 0.02
  → 2% of event costs for regulatory compliance, reputation protection

Data Source: Deloitte Risk Management Studies, Carbon Tax avoidance calculations
```

---

### 2.11 Return on Investment (ROI)

```
Implementation_Cost = Sustainable_Total × 0.10
  → Assumes 10% upfront investment in sustainable infrastructure

ROI_Percentage = (Total_Economic_Benefit / Implementation_Cost) × 100
```

**Example:**
```
Traditional Total: R40,000
Sustainable Total: R28,000 (30% direct savings)
Implementation Cost: R28,000 × 0.10 = R2,800
Total Economic Benefit: R15,000

ROI = (R15,000 / R2,800) × 100 = 536%
```

---

### 2.12 Payback Period

```
Monthly_Benefit = Total_Economic_Benefit / 12
Payback_Months = Implementation_Cost / Monthly_Benefit
```

*Assumes annualized benefits distributed evenly over 12 months.*

---

### 2.13 Net Present Value (NPV)

```
NPV = -Implementation_Cost + Σ(Total_Economic_Benefit / (1 + r)^t)
  Where:
    - r = 0.05 (5% discount rate)
    - t = 1 to 3 years (3-year horizon)
    - Annual benefit assumed constant
```

**Calculation:**
```
NPV = -Implementation_Cost + (Benefit/1.05¹) + (Benefit/1.05²) + (Benefit/1.05³)
```

**Example:**
```
Implementation: R2,800
Annual Benefit: R15,000

NPV = -2,800 + (15,000/1.05) + (15,000/1.1025) + (15,000/1.1576)
    = -2,800 + 14,286 + 13,605 + 12,957
    = R38,048
```

---

### 2.14 Internal Rate of Return (IRR)

**Simplified IRR Approximation:**
```
IRR ≈ ((Total_Economic_Benefit / Implementation_Cost) - 1) × 100
```

*This is a simplified formula; actual IRR would require iterative calculation or financial libraries.*

**Example:**
```
Benefit: R15,000
Implementation: R2,800

IRR ≈ ((15,000 / 2,800) - 1) × 100 = (5.36 - 1) × 100 = 436%
```

---

## 3. Industry Standards & Data Sources

### 3.1 Emission Factors Database

**Primary Sources:**
1. **UK DEFRA GHG Conversion Factors 2025**
   - Comprehensive greenhouse gas emission factors
   - Updated annually based on latest climate science
   - Covers transport, energy, materials, waste

2. **EPA (U.S. Environmental Protection Agency)**
   - GHG Equivalencies Calculator
   - Commercial Buildings Energy Consumption Survey (CBECS)
   - WARM Model (Waste Reduction Model)

3. **IPCC (Intergovernmental Panel on Climate Change)**
   - AR6 Report - Global Warming Potentials (GWP)
   - Methodology for national GHG inventories

4. **Eskom South Africa Grid Intensity**
   - **0.95 kg CO₂e per kWh** (coal-dominated grid, 2026)
   - Source: Eskom Integrated Report, South African Department of Energy

**Food Emissions:**
- **Our World in Data** - Environmental Impacts of Food
- **World Resources Institute (WRI)** - Protein Scorecard
- **Carbon Trust** - Food & Drink Standard
- Peer-reviewed studies: Poore & Nemecek (2018) Science journal

**Event Industry Benchmarks:**
- **ISO 20121:2024** - Event Sustainability Management Systems
- **GMIC (Green Meeting Industry Council)** - Best practices database
- **MeetGreen** - Industry carbon benchmarking studies

---

### 3.2 EcobServe Reference Bands (not an industry dataset)

**Carbon per Attendee (kg CO₂e):**
| Event Type | Reference typical | Reference low | Reference high |
|---|---|---|---|
| Indoor Conference | 45-62.5 | < 30 | > 100 |
| Outdoor Festival | 30-50 | < 20 | > 80 |
| Trade Show/Expo | 55-75 | < 35 | > 120 |
| Corporate Meeting | 35-50 | < 25 | > 75 |
| Virtual Event | 0.5-2 | < 0.5 | > 5 |

**Status:** these bands were set by EcobServe for scoring. An earlier version of this document attributed them to EIC, IMEX and MPI
research; no such published dataset could be found (Nov 2026 review), so the attribution was removed. For context, isla reports that UK
events emit about two tonnes of CO₂e per person on average once all travel is included (PCMA, 2025:
https://www.pcma.org/new-sustainability-report-event-carbon-emissions/). From the 2026-11 release, comparisons use the median of
EcobServe events of the same type once at least 10 exist (`backend/src/services/benchmark.service.ts`, public table at `/benchmarks`).

---

### 3.3 Carbon Offset Market Standards

**Certification Bodies:**
1. **Gold Standard** - Co-benefit focused, high-integrity offsets
2. **Verified Carbon Standard (VCS)** - Verra registry
3. **Climate Action Reserve** - North American projects
4. **South African National Carbon Registry** - Local projects

**Pricing (2026 Market Rates):**
| Certification | Price Range (USD/tonne) | ZAR/tonne |
|---|---|---|
| Voluntary Market Average | $20-30 | R360-540 |
| Gold Standard | $30-45 | R540-810 |
| VCS | $25-35 | R450-630 |
| Premium Co-benefits | $45-65 | R810-1,170 |
| South African Projects | $10-15 | R180-250 |

**Source:**
- Ecosystem Marketplace - State of Voluntary Carbon Markets 2025
- Carbon Credit Capital - Price tracking database
- South African National Carbon Offset Registry

---

## 4. Regional Pricing Models

### 4.1 Carbon Tax & Pricing by Region

**South Africa:**
- **Carbon Tax Rate**: R308 per tonne CO₂e (from 1 Jan 2026; read by year from carbon_price_schedule)
- **Tax-Free Allowances**: 60-95% for various sectors
- **Source**: South African Carbon Tax Act No. 15 of 2019 (as amended)

**United States:**
- **No federal carbon tax** (voluntary market)
- **California Cap-and-Trade**: ~$30-35 per tonne
- **Regional Grid Intensity**: 0.38-0.85 kg CO₂e/kWh (varies by state)

**European Union:**
- **EU ETS Price**: €80-95 per tonne (~$85-100 USD)
- **Grid Intensity**: 0.25-0.45 kg CO₂e/kWh (varies by country)

**United Kingdom:**
- **UK ETS Price**: £70-80 per tonne (~$90-105 USD)
- **Grid Intensity**: 0.23 kg CO₂e/kWh (2026, heavy renewable mix)

**Canada:**
- **Federal Carbon Pricing**: CAD $65/tonne (2026, rising to $170 by 2030)
- **Grid Intensity**: 0.12-0.80 kg CO₂e/kWh (provincial variation)

**Australia:**
- **Safeguard Mechanism**: AUD $25-35/tonne (voluntary compliance)
- **Grid Intensity**: 0.65 kg CO₂e/kWh (coal-heavy, transitioning)

---

### 4.2 Water & Waste Disposal Costs by Region

**Water Costs (per liter):**
| Region | Cost (Local Currency) | USD Equivalent |
|---|---|---|
| South Africa (ZA) | R0.072 | $0.004 |
| United States (US) | $0.004 | $0.004 |
| European Union (EU) | €0.006 | $0.0065 |
| United Kingdom (UK) | £0.005 | $0.0065 |
| Canada (CA) | CAD $0.003 | $0.0022 |
| Australia (AU) | AUD $0.008 | $0.0053 |

**Waste Disposal Costs (per kg):**
| Region | Cost (Local Currency) | USD Equivalent |
|---|---|---|
| South Africa (ZA) | R2.16 | $0.12 |
| United States (US) | $0.12 | $0.12 |
| European Union (EU) | €0.18 | $0.19 |
| United Kingdom (UK) | £0.15 | $0.19 |
| Canada (CA) | CAD $0.10 | $0.074 |
| Australia (AU) | AUD $0.14 | $0.093 |

**Source:**
- Municipal utility pricing databases (2026 averages)
- World Bank Water Pricing Database
- OECD Waste Management Statistics

---

## 5. Sustainability Scoring Algorithms

### 5.1 Green Score (Event Footprint Calculator)

See §1.8 for the full formula. Worked examples (indoor conference):

| kg CO₂e per attendee | Score | Tier |
|---|---|---|
| 0 | 100 | Platinum |
| 30 (best in class) | 90 | Platinum |
| 50.2 | 64 | Silver |
| 53.75 (reference typical) | 60 | Silver |
| 100 (poor) | 20 | Bronze |
| 200 | 10 | Bronze |

---

### 5.2 Carbon Score (Event Monitoring Service)

Used by the backend monitoring system for real-time event tracking:

```
Carbon_Score = max(0, min(100, 100 - ((Carbon_per_Attendee - 30) × 1.4)))

  Where:
    - Excellent: < 30 kg/attendee → Score > 85
    - Poor: > 100 kg/attendee → Score = 0
```

---

### 5.3 Sustainability Score (Offsetting & Initiatives)

```
Sustainability_Score = min(100, Offset_Percentage + 20)

  Where:
    Offset_Percentage = (Carbon_Offset_Purchased / Total_Carbon) × 100
    Base_Points = 20 (for basic sustainability initiatives)
```

---

### 5.4 Overall Event Score

```
Overall_Score = (Carbon_Score + Sustainability_Score + Efficiency_Score) / 3

  Where:
    - Carbon_Score: Based on emissions intensity
    - Sustainability_Score: Based on offsets and initiatives
    - Efficiency_Score: 75 (placeholder - can be enhanced with planning metrics)
```

---

### 5.5 Performance Rating vs. Industry

**Formula:**
```
Performance_Ratio = Your_Carbon_per_Attendee / Industry_Average

Rating:
  - Excellent: Ratio ≤ 0.5 (50% below average)
  - Good: Ratio ≤ 0.8 (20% below average)
  - Average: 0.8 < Ratio ≤ 1.2 (within ±20%)
  - Needs Improvement: Ratio > 1.2 (20%+ above average)
```

**Percentile Mapping:**
- Excellent: 90th percentile
- Good: 75th percentile
- Average: 50th percentile
- Needs Improvement: 25th percentile

---

## 6. Tax Incentive Calculations (South Africa)

### 6.1 Section 12L: Energy Efficiency Tax Incentive

**Overview:**
Tax deduction for energy efficiency savings, administered by SANEDI (South African National Energy Development Institute).

**Formula:**
```
Section_12L_Deduction = kWh_Saved × R0.95

  Where:
    kWh_Saved = Carbon_Reduction_kg / 0.95
      → 0.95 kg CO₂e per kWh (Eskom grid emission factor)
```

**Example:**
```
Carbon Reduction: 1,000 kg CO₂e
kWh Saved = 1,000 / 0.95 = 1,053 kWh
Deduction = 1,053 × R0.95 = R1,000.35
```

**Eligibility:**
- Measurable energy savings verified by independent body
- Application submitted to SANEDI with M&V report
- Maximum claim: R18 million per annum (2026 limit)

**Legislative Source:**
- Income Tax Act Section 12L
- SANEDI Energy Efficiency Incentive Regulations (2023 amendment)

---

### 6.2 Section 12B: Accelerated Depreciation for Renewable Energy

**Overview:**
Accelerated depreciation schedule for renewable energy equipment purchases.

**Depreciation Schedule:**
- Year 1: **50%**
- Year 2: **30%**
- Year 3: **20%**

**Formula:**
```
Year_1_Allowance = Renewable_Investment × 0.50

  Where:
    Renewable_Investment = Total_Investment × Renewable_Percentage
      → Assumed 30% of sustainability investment is renewable equipment
```

**Example:**
```
Total Sustainability Investment: R100,000
Renewable Portion (30%): R30,000

Year 1 Deduction = R30,000 × 0.50 = R15,000
Year 2 Deduction = R30,000 × 0.30 = R9,000
Year 3 Deduction = R30,000 × 0.20 = R6,000
```

**Eligibility:**
- Equipment must be new (not second-hand)
- Renewable energy technology (solar, wind, hydro, biomass)
- Used for business purposes (trade income generation)

**Legislative Source:**
- Income Tax Act Section 12B (as amended 2024)
- South African Revenue Service (SARS) Renewable Energy Guidelines

---

### 6.3 Carbon Tax Act Savings

**Overview:**
Savings from reduced carbon tax liability due to lower emissions.

**Formula:**
```
Carbon_Tax_Savings = Carbon_Reduction_Tonnes × Carbon_Tax_Rate

  Where:
    Carbon_Tax_Rate = R308 per tonne CO₂e (headline rate from 1 Jan 2026, Budget 2026)
    Read from carbon_price_schedule by year (migration 018); indicative path to ~R462 by 2030

  Reported as "avoided carbon cost". It is a direct tax saving only for registered
  carbon-tax payers and is NOT added to the total tax benefit.
```

**Tax-Free Allowances (Reduce effective rate):**
- Basic Tax-Free Allowance: **60%**
- Performance Allowance (achieving targets): **5-10%**
- Carbon Budget Allowance: **5%**
- Offset Allowance (verified offsets): **5-10%**
- Trade Exposure Allowance (export industries): **10%**

**Effective Tax Rate (Example for General Business):**
```
Gross Rate: R308/tonne
Basic Allowance (60%): -R184.80
Performance Allowance (5%): -R15.40
Effective Rate: ~R107.80 per tonne (35% of gross rate)
```

**Example Calculation:**
```
Carbon Reduction: 5 tonnes CO₂e
Gross Savings = 5 × R308 = R1,540
Net Savings (with 60% allowance) = 5 × R55.65 = R278.25
```

**Legislative Source:**
- Carbon Tax Act No. 15 of 2019 (as amended)
- National Treasury Carbon Tax Rates Schedule
- Department of Environment, Forestry and Fisheries Regulations

---

### 6.4 Total Tax Benefit Calculation

Sections 12L and 12B are **deductions from taxable income**, not cash. The cash benefit is the deduction multiplied by the corporate income tax rate (27%). The avoided carbon cost is shown separately and is not added, because it is a direct saving only for registered carbon-tax payers.

**Formula:**
```
Total_Tax_Benefit = (Section_12L_Deduction + Section_12B_Year1_Allowance) × 27%
Avoided_Carbon_Cost (separate) = Carbon_Reduction_Tonnes × Carbon_Tax_Rate(year)
```

**Example:**
```
Event Details:
- Carbon Reduction: 2,000 kg CO₂e (2 tonnes)
- Sustainability Investment: R50,000
- Renewable Equipment Investment: R15,000 (30% of total)

Section 12L:
  kWh Saved = 2,000 / 0.95 = 2,105 kWh
  Deduction = 2,105 × R0.95 = R2,000 → tax saved R2,000 × 27% = R540

Section 12B (Year 1):
  Allowance = R15,000 × 0.50 = R7,500 → tax saved R7,500 × 27% = R2,025

Total Tax Benefit (Year 1) = R540 + R2,025 = R2,565

Avoided carbon cost (reported separately): 2 t × R308 = R616
```

**ROI Impact:**
```
Gross Investment: R50,000
Tax Benefits: R2,565
Net Investment: R47,435 (5.1% reduction)
```

Section 12L needs measurement and verification by a SANEDI-accredited professional. Confirm that each incentive is still in force for the year of assessment.

---

### 6.5 Other Regional Tax Incentives (Summary)

**United States:**
- **Renewable Energy Tax Credit**: 30% federal credit for renewable energy use
- **Energy Efficient Commercial Building Deduction** (179D): Up to $5.00/sq ft
- **Sustainable Aviation Fuel Credit**: $1.25-$1.75 per gallon

**European Union:**
- **EU Taxonomy Alignment**: Access to green financing (lower interest rates)
- **VAT Reductions**: Some member states offer VAT exemptions for sustainable services
- **Innovation Fund**: Grants for breakthrough low-carbon technologies

**United Kingdom:**
- **Enhanced Capital Allowances (ECA)**: 100% first-year allowance for energy-efficient equipment
- **Climate Change Levy Exemption**: Renewable electricity exempt from climate change levy

**Canada:**
- **Canada Greener Homes Grant**: Up to CAD $5,000 for energy retrofits
- **Clean Technology Investment Tax Credit**: 30% credit for clean tech equipment
- **Scientific Research & Experimental Development** (SR&ED): R&D credits for green innovation

**Australia:**
- **Instant Asset Write-Off**: 100% deduction for eligible depreciating assets
- **Emissions Reduction Fund**: Payments for verified emissions reductions
- **Renewable Energy Target** (RET): Large-scale Generation Certificates (LGCs)

**Data Source:**
- National tax codes and revenue service websites (2026 updates)
- KPMG Global Tax & Climate Change Survey 2025
- Deloitte International Tax & Sustainability Practice

---

## 7. Calculation Example: Full Event

### 7.1 Event Scenario

**Event Details:**
- **Type**: Indoor conference
- **Venue Size**: Medium
- **Duration**: 2 days
- **Attendees**: 150
- **Energy Source**: Grid electricity
- **Meals**: Mixed menu (50% meat, 50% plant-based)
- **Beverages**: Standard
- **Transport**: Mixed (50% car, 50% public transit)
- **Average Distance**: 40 km
- **Shuttle**: No
- **Printed Materials**: Standard
- **Decorations**: Standard
- **Swag Bags**: Yes
- **Digital Alternatives**: No

---

### 7.2 Footprint Calculation

**Venue CO₂:**
```
= 150 (indoor) × 1.0 (medium) × 2 (days) × 1.0 (grid)
= 300 kg CO₂e
```

**F&B CO₂:**
```
= 150 (guests) × (4.5 (mixed meals) + 1.5 (standard beverages))
= 150 × 6.0 = 900 kg CO₂e
```

**Transport CO₂:**
```
= 150 (attendees) × 40 (km) × 0.15 (mixed transport) × 1.0 (no shuttle)
= 900 kg CO₂e
```

**Materials CO₂:**
```
= (15 (standard materials) × (150/10)) + 30 (standard decor) + (150 × 2 (swag)) - 0
= (15 × 15) + 30 + 300 - 0
= 225 + 30 + 300 = 555 kg CO₂e
```

**Total CO₂:**
```
= 300 + 900 + 900 + 555 = 2,655 kg CO₂e
```

**Per Attendee:** 2,655 / 150 = **17.7 kg CO₂e** ✅ (Excellent - below 30 kg threshold)

**Water:**
```
= (150 × 80) + (300 × 2) + (555 × 5)
= 12,000 + 600 + 2,775 = 15,375 liters
```

**Waste:**
```
= (150 × 1.5) + (150 × 0.3) + (30 × 0.5)
= 225 + 45 + 15 = 285 kg
```

**Green Score:**
```
Per attendee = 2,655 / 150 = 17.7 kg CO₂e (indoor venue → conference benchmarks)
17.7 ≤ 30 (best in class), so Score = 100 − 10 × (17.7 / 30) = 94.1
  → Rounds to 94 (Platinum: best in class for this type of event)
```

---

### 7.3 Cost & Savings Calculation

**Traditional Costs:**
- Venue: R20,000
- Energy: R5,000
- Catering: R22,500 (R150/person)
- Transport: R7,500
- Materials: R6,000
- Waste: R1,500
- **Total Traditional**: **R62,500**

**Sustainable Scenario Assumptions:**
- Sustainability Level: Moderate (0.7×)
- Switch to renewable energy venue
- Offer vegetarian options
- Provide shuttle service
- Go digital, no swag

**Savings Calculations:**
- **Venue**: 28% × R20,000 = **R5,600**
- **Energy**: 45% × R5,000 = **R2,250**
- **Catering**: 30% × R22,500 = **R6,750**
- **Transport**: 32% × R7,500 = **R2,400**
- **Materials**: 75% × R6,000 = **R4,500**
- **Waste**: 55% × R1,500 = **R825**

**Total Direct Savings**: **R22,325** (36% reduction)
**Sustainable Total**: R62,500 - R22,325 = **R40,175**

**Environmental Values:**
- Carbon Value: 2,655 kg × R0.308 = **R818** (the US social cost of carbon is applied only to USD prices, so currencies are not mixed)
- Water Value: 15,375 liters × R0.072 = **R1,107**
- Waste Value: 285 kg × R2.16 = **R616**

**Brand & Risk Value:**
- Brand Value: R62,500 × 0.03 × (12/100) = **R225**
- Risk Mitigation: R62,500 × 0.02 = **R1,250**

**Total Economic Benefit:**
```
= R22,325 + R558 + R1,107 + R616 + R225 + R1,250 = R26,081
```

**ROI:**
```
Implementation Cost = R40,175 × 0.10 = R4,018
ROI = (R26,081 / R4,018) × 100 = 649%
```

**Payback:** 1.8 months (R4,018 / (R26,081/12))

---

## 8. Limitations & Assumptions

### 8.1 Calculator Limitations

1. **Simplified Models**: Calculations use average emission factors unless site-specific data is entered
2. **Scope 3 Emissions**: Includes attendee travel but not full supply chain
3. **Regional Variation**: Emission factors vary by local grids and infrastructure
4. **Behavior Assumptions**: Actual attendee behavior may differ from model assumptions

### 8.2 Key Assumptions

1. **Energy Grid Factors**: Based on 2026 national averages (actual grids vary regionally)
2. **Transport Distances**: User-reported averages (not GPS-verified)
3. **Food Waste**: Assumes 30% food waste for non-optimized events
4. **Material Lifecycle**: Does not include full cradle-to-grave analysis
5. **Cost Savings**: Based on industry studies, actual savings depend on implementation quality

### 8.3 Recommended Enhancements

For **Impact Leader** and **Enterprise Custom** users, EcobServe offers:
- Real-time IoT sensor data integration
- Supplier-specific emission factors
- AI-powered predictive modeling
- Custom LCA (Life Cycle Assessment) reports
- Third-party verification and ISO 20121 certification support

---

## 9. Revision History

| Version | Date | Changes | Author |
|---|---|---|---|
| 3.0 | 2026-11-21 | Added detailed methodology v2 (§0): nine NZCE categories, Estimate/Plan/Measure, country grid factors, accommodation, survey-based travel, data quality and uncertainty, Scope 1/2/3 mapping, versioned factor sets. Quick calculator: "none" options now count as zero (previously defaulted to standard). Carbon tax updated to R308/t and reported separately as avoided carbon cost; tax incentive totals now = deductions × 27% corporate tax rate. | EcobServe Engineering Team |
| 2.0 | 2026-03-28 | Comprehensive documentation of all formulas, added regional pricing, tax incentives | EcobServe Engineering Team |
| 1.5 | 2025-11-15 | Added Cost & Savings calculator methodology | Engineering Team |
| 1.0 | 2025-06-01 | Initial footprint calculator documentation | Founding Team |

---

## 10. References & Citations

### Primary Research

1. Poore, J., & Nemecek, T. (2018). "Reducing food's environmental impacts through producers and consumers." *Science*, 360(6392), 987-992.

2. IPCC (2021). *Climate Change 2021: The Physical Science Basis*. Contribution of Working Group I to the Sixth Assessment Report.


4. US EPA (2024). *Greenhouse Gas Equivalencies Calculator - Methodology Document*.

5. UK DEFRA (2025). *Government GHG Conversion Factors for Company Reporting*.

### Standards & Frameworks

6. ISO 20121:2024 - *Event Sustainability Management Systems*

7. GHG Protocol - *Corporate Value Chain (Scope 3) Accounting and Reporting Standard*

8. Global Reporting Initiative (GRI) - *Event Organizers Sector Supplement*

### Industry Data

9. MeetGreen (2024). *Sustainable Event Benchmarking Report*

10. IMEX Frankfurt (2024). *Sustainability Research & Best Practices*

11. Green Meeting Industry Council (GMIC) - *Carbon Footprinting Toolkit*

### Legislative & Regulatory

12. South African Carbon Tax Act No. 15 of 2019 (as amended 2024)

13. Income Tax Act Section 12L & 12B - SARS Interpretation Notes

14. European Union Emissions Trading System (EU ETS) - Regulatory Updates 2026

---

**Document Ends**

For questions or clarifications, contact:
📧 **support@ecobserve.com**
🌐 **https://ecobserve.com**

