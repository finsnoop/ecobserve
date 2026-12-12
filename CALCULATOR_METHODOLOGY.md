# EcobServe Calculator Methodology

**Version:** 4.0  
**Last Updated:** December 12, 2026  
**Author:** EcobServe Engineering Team  

Every figure EcobServe shows is either a quantity the organiser entered, or that quantity multiplied by a published emission factor. Values that are EcobServe assumptions are labelled as such in the factor set and lower the data-quality score.

---

## Table of Contents
0. [Methodology v2](#0-methodology-v2-the-only-engine)
1. [Reduction levers and format comparison](#1-reduction-levers-and-format-comparison)
2. [Costs](#2-costs)
3. [Data sources](#3-data-sources)
4. [Benchmarks](#4-benchmarks)
5. [Tax incentives (South Africa)](#5-tax-incentives-south-africa)
6. [Limitations](#6-limitations)
7. [References](#7-references)

---

## 0. Methodology v2 (the only engine)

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
               intensity: indoor/hybrid 0.08, outdoor 0.01 kWh/m²/h; hours 10/day   [EcobServe assumptions]
Fuels_kg       = litres or kWh × fuel factor (diesel 2.66155 kg/L, petrol 2.33984 kg/L, LPG 1.55713 kg/L,
                 natural gas 0.18296 kg/kWh)                                   [DESNZ 2025]
```

Grid factors come from one dataset for every country: the carbon intensity of electricity generation published by Ember and the Energy Institute through Our World in Data, latest year per country (212 countries, including all 54 African countries). Examples: South Africa 0.699 kg/kWh (2025), Kenya 0.095, Nigeria 0.456, Namibia 0.049, UK 0.217. Countries without data use the world value (0.458) and the report shows a warning. A renewable share entered **without** certificate evidence is ignored.

National utilities may publish a different "grid emission factor" for Scope 2 reporting (for example a factor per kWh sent out). EcobServe uses the single cited dataset above for consistency across countries.

### 0.3 Travel

```
Public transport and flights:  kg = people × one_way_km × (2 if return) × factor (kg per passenger-km)
Cars and motorbikes:           kg = (people ÷ occupancy) × km × factor (kg per vehicle-km); occupancy 1.5 [EcobServe assumption]
Electric cars:                 kg = vehicle-km × 0.207 kWh/km × Grid_factor(event country)
                               (0.207 = DESNZ 2025 average BEV 0.03663 kg/km ÷ UK grid 0.177 kg/kWh)
```

| Mode | kg CO₂e per unit (DESNZ 2025) |
|---|---|
| Domestic flight | 0.22928 per pkm with RF (0.13552 without) |
| Short-haul economy / business | 0.12576 / 0.18863 with RF |
| Long-haul economy / premium / business / first | 0.11704 / 0.18726 / 0.3394 / 0.46814 with RF |
| National rail / international rail / light rail | 0.03546 / 0.00446 / 0.0286 per pkm |
| Coach / local bus / taxi | 0.02776 / 0.10385 / 0.14861 per pkm |
| Car petrol / diesel / hybrid / unknown | 0.16272 / 0.17304 / 0.12825 / 0.16725 per vehicle-km |
| Motorbike | 0.11367 per vehicle-km |
| Minibus taxi | 0.0213 per pkm: average diesel van 0.25561 kg/km ÷ 12 passengers (occupancy is an EcobServe assumption) |

- **Flights.** By default the factors include the extra warming effect of high-altitude emissions (DESNZ "with RF"). Organisers can switch this off; the report then uses the DESNZ "without RF" factors and always shows both figures.
- **Survey data.** Anonymous attendee responses are grouped by mode and scaled to full attendance (attendees ÷ responses). The response rate is printed on the report.
- **Travel data quality:**
  - Response rate ≥ 50% → *primary*
  - Response rate below 50% → *secondary*
  - No survey → *estimate*

### 0.4 Accommodation

```
kg = room-nights × hotel factor(country)     DESNZ 2025 "hotel stay": e.g. ZA 51.4, UK 10.4, US 16.1, Egypt 44.2 kg per room-night
```

Countries not covered by DESNZ use 32.1 kg, the median of the 39 DESNZ country and city hotel factors (derived by EcobServe).

### 0.5 Food

```
kg = Σ meals by type × per-meal factor
     meat-heavy 3.25, mixed with meat 2.31, fish 1.57, vegetarian 1.38, vegan 0.82 kg CO₂e per meal
```

Per-meal factors are one third of the daily dietary emissions reported by Scarborough et al. (2023, *Nature Food* 4:565–574, Table 2) for high meat-eaters, medium meat-eaters, fish-eaters, vegetarians and vegans, converted to CO₂e with IPCC AR6 GWP100 (CH₄ 27.0, N₂O 273). The diet figures include drinks, so drinks are not counted separately.

### 0.6 Materials, freight, waste, water, digital

```
Materials kg = (kg of material ÷ expected uses) × material factor   (reusable stands are allocated over their uses)
               paper 1.345, average plastics 3.172, textiles 22.31, wood 0.2695, aluminium 9.116, steel 2.864, glass 1.403 kg/kg
Freight kg   = tonnes × km × factor (HGV 0.10163, van 0.6313, rail 0.02779, sea 0.01612, air 0.89939 kg/tonne-km)
Waste kg     = Σ kg by treatment × factor (C&I landfill 0.52053, food to landfill 0.70031, recycling 0.00469,
               composting 0.00898, anaerobic digestion 0.00898, incineration with energy recovery 0.00469 kg/kg;
               donated food 0 [EcobServe assumption])
Diversion %  = kg not sent to landfill ÷ total kg
Water kg     = m³ × 0.36218 (supply 0.1913 + treatment 0.17088)
Digital kg   = viewer-hours × 0.055 (Carbon Trust 2021, Europe average)
```

Materials, freight, waste and water factors are DESNZ 2025 values (material use: primary production; waste disposal). DESNZ attributes the benefit of recycling to the material's next user, so recycling and incineration factors cover only collection and processing.

### 0.7 Data quality and uncertainty

Each category is tagged with a data-quality level. The tag is either chosen by the user or set automatically: metered or invoiced data is *primary*, supplier averages are *secondary*, and defaults are *estimate*.

```
Data quality score  = Σ(kg × weight) ÷ total kg × 100     weight: primary 1, secondary 0.5, estimate 0
Uncertainty (kg)    = √ Σ (category kg × u)²               u: primary 5%, secondary 15%, estimate 30%  [EcobServe assumptions]
Reported range      = total ± uncertainty
```

### 0.8 Data quality score (shown on certificates)

The 0–100 data-quality score is the share of the total footprint built on primary data, with secondary data counting half and estimates counting zero (§0.7). Certificates show this score; EcobServe does not grade events against reference bands. Certificates are issued only from a Measure (actuals) calculation, recalculated on the server from the stored inputs.

### 0.9 Worked example (also a unit test)

A 2-day, 200-person conference in Johannesburg, Measure mode, factor set 2026.2:

| Line | Calculation | kg CO₂e |
|---|---|---|
| Electricity | 5,000 kWh × 0.699 | 3,495.00 |
| Generator diesel | 200 L × 2.66155 | 532.31 |
| Car travel | 150 people ÷ 1.5 = 100 cars × 60 km × 0.16272 | 976.32 |
| Domestic flights | 50 × 2,600 km × 0.22928 | 29,806.40 |
| Hotels | 100 room-nights × 51.4 | 5,140.00 |
| Meals | 400 vegetarian × 1.38 + 200 mixed with meat × 2.31 | 1,014.00 |
| Waste | 100 kg landfill × 0.52053 + 50 kg recycling × 0.00469 + 50 kg compost × 0.00898 | 52.74 |
| Water | 20 m³ × 0.36218 | 7.24 |
| **Total** | | **41,024.01** (205.1 kg per attendee) |

### 0.10 Factor sources and review status

Factor set **2026.2** was reviewed on 21 November 2026. Every value was taken from the source file named next to it in `backend/src/shared/factors.ts`:

- UK DESNZ, *Greenhouse gas reporting: conversion factors 2025*, flat file v1 (June 2025): fuels, travel, hotels, materials, freight, waste, water.
- Ember and Energy Institute via Our World in Data energy dataset: grid electricity by country (latest year available, 2022–2025).
- Scarborough et al. (2023), *Nature Food*, Table 2: food.
- Carbon Trust (2021), *Carbon impact of video streaming*: streaming.

Values that are EcobServe assumptions rather than published factors (floor-area intensity, hours per day, car and minibus occupancy, the hotel fallback, uncertainty percentages and the donated-food factor) are labelled as such in the factor file and on reports. Set 2026.1 contained unreviewed approximations and was never released. Next review: when DESNZ publishes the 2026 factors (June 2026 per the 2025 file) and each January thereafter (OPS-01).

### 0.11 Limitations

- Scope 3 of the event's supply chain beyond the listed categories (for example the embodied carbon of AV equipment) is not included.
- Per-meal food factors are averages and do not reflect specific recipes.
- Hotel factors are national averages, not property-specific figures.
- Survey scaling assumes that non-respondents travelled like respondents.
- Results are planning-grade estimates and are **not third-party verified**.

---

## 1. Reduction levers and format comparison

Code: `backend/src/shared/scenarios.ts` (used by the workspace and by `POST /api/workspace/levers` and `/formats`).

Each lever is the difference between two runs of the engine: the user's inputs, and the same inputs with one change applied. No saving percentage is assumed, and a lever appears only when the user has entered the data it acts on.

| Lever | Change applied to the inputs |
|---|---|
| Beef meals to vegetarian | beef meals counted as vegetarian |
| Vegetarian menu | all meat meals counted as vegetarian |
| Short flights to rail | domestic and short-haul flights up to 800 km one way become national rail (cut-off: roughly a day by train; EcobServe choice) |
| Cars to coach | car travellers counted as coach passengers |
| Paperless | printed paper removed |
| Divert waste | landfill food waste composted, landfill general waste recycled |
| Renewable electricity certificates | market-based Scope 2 only: the grid line is set to zero for market-based reporting; the location-based total does not change |

**Format comparison:** for a remote share *s*, attendee travel, attendee room-nights and meals are multiplied by (1 − *s*), and remote attendees add attendees × *s* × days × hours per day viewer-hours of streaming (Carbon Trust 2021). Virtual removes venue energy. Hours per day and the hybrid share are entered by the user.

---

## 2. Costs

Code: `CostsPanel` in `src/components/workspace/Panels.tsx`. Only prices the user enters are used:

```
Carbon cost          = total tonnes CO₂e × user's carbon price per tonne
Electricity cost     = venue kWh × user's tariff per kWh
Value of a lever     = tonnes saved × user's carbon price
```

No saving percentages, implementation costs, ROI, payback or NPV are estimated. The cost of buying the alternatives (menus, tickets, contractors) is not included.

---

## 3. Data sources

Factor set (see `backend/src/shared/factors.ts`): UK DESNZ conversion factors 2025, Ember/Energy Institute grid intensity via Our World in Data, Scarborough et al. (2023) for food, Carbon Trust (2021) for streaming. Global warming potentials are IPCC AR6 GWP100. Every report lists each factor used with its source.

**Carbon offsets:** EcobServe does not publish offset prices. Credits are retired through registry-listed projects (Gold Standard, Verra VCS; South Africa: COAS-eligible offsets under the Carbon Tax Act).

---

## 4. Benchmarks

Code: `backend/src/services/benchmark.service.ts`; public table at `/benchmarks`.

Comparisons use the median (with 25th and 75th percentiles) of the latest saved result per event of the same type on EcobServe, once at least `BENCHMARK_MIN_SAMPLE` (default 10) exist. Below that the API returns `basis: 'insufficient-data'` and no comparison is shown. For context, isla reports that UK events emit about two tonnes of CO₂e per person on average once all travel is included (PCMA, 2025).

---

## 5. Tax incentives (South Africa)

Code: `backend/src/services/tax-incentive.service.ts` (`POST /api/planner/tax-incentives`). All inputs are entered by the user:

```
Section 12L deduction  = kWhSaved (from a SANEDI-registered M&V report) × R0.95
Section 12B allowance  = renewableInvestmentZar × (100% if solar PV ≤ 1 MW, else 50% in year one; then 30%, 20%)
Tax saved              = deductions × 27% corporate income tax rate
Avoided carbon tax     = carbonReductionKg / 1000 × SA carbon tax rate for the year (carbon_price_schedule)
```

The avoided carbon tax is reported separately and is a direct saving only for registered carbon-tax payers. Sources: Income Tax Act s12L and s12B; SARS guide IT39; Section 12L extended to 31 December 2030 (Department of Electricity and Energy, 14 Aug 2025); R0.95/kWh per the 2015 amendment (confirm the rate in force with SARS). Results are planning estimates; eligibility must be confirmed with SARS or a tax practitioner.

---

## 6. Limitations

1. Average emission factors are used unless the user enters site-specific data; the data-quality score and uncertainty range show how much of the result rests on primary data.
2. Material factors are for primary production (cradle to gate), not full life cycle.
3. Travel distances come from the user or the attendee survey and are not GPS-verified.
4. Results are not a third-party verification or audit.

---

## Revision History

| Version | Date | Changes | Author |
|---|---|---|---|
| 4.0 | 2026-12-12 | Methodology v2 is the only engine. Retired: the quick estimate (v1), the green score and its reference bands, the pre-assessment wizard, the cost & savings calculator with assumed percentages, the event-monitoring scores and the basic recommendations. Added: reduction levers and format comparison computed by rerunning the engine (§1), costs from user-entered prices only (§2), Section 12L/12B from user-entered figures (§5). | EcobServe Engineering Team |
| 3.1 | 2026-11-21 | Factor set 2026.2: every factor checked against its source file (DESNZ 2025 flat file, Our World in Data/Ember grid data for 212 countries, Scarborough et al. 2023, Carbon Trust 2021). Several 2026.1 approximations were wrong and were corrected (e.g. domestic flight 0.273→0.229, SA hotel 44.4→51.4, water 0.421→0.362, per-meal food factors). Reference bands relabelled as EcobServe bands (no published source). Assumptions labelled. | EcobServe Engineering Team |
| 3.0 | 2026-11-21 | Added detailed methodology v2 (§0): nine NZCE categories, Estimate/Plan/Measure, country grid factors, accommodation, survey-based travel, data quality and uncertainty, Scope 1/2/3 mapping, versioned factor sets. Quick calculator: "none" options now count as zero (previously defaulted to standard). Carbon tax updated to R308/t and reported separately as avoided carbon cost; tax incentive totals now = deductions × 27% corporate tax rate. | EcobServe Engineering Team |
| 2.0 | 2026-03-28 | Comprehensive documentation of all formulas, added regional pricing, tax incentives | EcobServe Engineering Team |
| 1.5 | 2025-11-15 | Added Cost & Savings calculator methodology | Engineering Team |
| 1.0 | 2025-06-01 | Initial footprint calculator documentation | Founding Team |

---

## 7. References & Citations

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

