/**
 * Versioned emission-factor library (production plan P1-01).
 *
 * Every calculation stores FACTOR_SET.version, so a saved result can always be reproduced
 * with the factors it was made with. To update factors: copy the set, change the values,
 * bump the version, and add a row to the methodology revision history. Never edit a
 * released set in place.
 *
 * IMPORTANT: values in 2026.1 are transcribed approximations of the public sources named
 * on each factor. Before publishing results externally, check each value against the
 * source spreadsheet for the stated year (task OPS-01) and set `reviewed: true` on the set.
 *
 * Must stay free of Node- and browser-specific imports (shared with the frontend).
 */

export interface Factor {
  /** kg CO2e per unit */
  value: number;
  unit: string;
  source: string;
  year: number;
}

const DESNZ = 'UK DESNZ/DEFRA GHG conversion factors';
const EMBER = 'Ember yearly electricity data (location-based generation intensity)';

export const FACTOR_SET = {
  version: '2026.1',
  reviewed: false,

  /** Grid electricity, kg CO2e per kWh, by ISO 3166 alpha-2 country code. */
  grid: {
    ZA: { value: 0.95, unit: 'kWh', source: 'Eskom integrated report (grid emission factor)', year: 2024 },
    KE: { value: 0.09, unit: 'kWh', source: EMBER, year: 2023 },
    NG: { value: 0.40, unit: 'kWh', source: EMBER, year: 2023 },
    GH: { value: 0.42, unit: 'kWh', source: EMBER, year: 2023 },
    RW: { value: 0.30, unit: 'kWh', source: EMBER, year: 2023 },
    UG: { value: 0.05, unit: 'kWh', source: EMBER, year: 2023 },
    TZ: { value: 0.35, unit: 'kWh', source: EMBER, year: 2023 },
    ET: { value: 0.02, unit: 'kWh', source: EMBER, year: 2023 },
    EG: { value: 0.47, unit: 'kWh', source: EMBER, year: 2023 },
    MA: { value: 0.63, unit: 'kWh', source: EMBER, year: 2023 },
    BW: { value: 0.95, unit: 'kWh', source: EMBER, year: 2023 },
    NA: { value: 0.25, unit: 'kWh', source: EMBER, year: 2023 },
    ZM: { value: 0.12, unit: 'kWh', source: EMBER, year: 2023 },
    ZW: { value: 0.60, unit: 'kWh', source: EMBER, year: 2023 },
    MU: { value: 0.75, unit: 'kWh', source: EMBER, year: 2023 },
    GB: { value: 0.207, unit: 'kWh', source: DESNZ, year: 2024 },
    DE: { value: 0.38, unit: 'kWh', source: EMBER, year: 2023 },
    FR: { value: 0.056, unit: 'kWh', source: EMBER, year: 2023 },
    NL: { value: 0.33, unit: 'kWh', source: EMBER, year: 2023 },
    ES: { value: 0.17, unit: 'kWh', source: EMBER, year: 2023 },
    SE: { value: 0.04, unit: 'kWh', source: EMBER, year: 2023 },
    US: { value: 0.37, unit: 'kWh', source: EMBER, year: 2023 },
    CA: { value: 0.13, unit: 'kWh', source: EMBER, year: 2023 },
    AU: { value: 0.53, unit: 'kWh', source: EMBER, year: 2023 },
    AE: { value: 0.42, unit: 'kWh', source: EMBER, year: 2023 },
    IN: { value: 0.71, unit: 'kWh', source: EMBER, year: 2023 },
    CN: { value: 0.58, unit: 'kWh', source: EMBER, year: 2023 },
    BR: { value: 0.10, unit: 'kWh', source: EMBER, year: 2023 },
    WORLD: { value: 0.48, unit: 'kWh', source: EMBER + ' (world average)', year: 2023 },
  } as Record<string, Factor>,

  /** Fuels burned on site. */
  fuel: {
    diesel_litre: { value: 2.70, unit: 'litre', source: DESNZ + ' (diesel, 100% mineral)', year: 2024 },
    petrol_litre: { value: 2.35, unit: 'litre', source: DESNZ + ' (petrol, 100% mineral)', year: 2024 },
    lpg_litre: { value: 1.56, unit: 'litre', source: DESNZ + ' (LPG)', year: 2024 },
    natural_gas_kwh: { value: 0.183, unit: 'kWh (gross CV)', source: DESNZ + ' (natural gas)', year: 2024 },
  } as Record<string, Factor>,

  /**
   * Passenger transport, kg CO2e per passenger-km. Flight factors INCLUDE the extra
   * warming effect of high-altitude emissions (DESNZ "with RF"); see RF_UPLIFT.
   */
  travel: {
    flight_domestic: { value: 0.27258, unit: 'passenger-km', source: DESNZ + ' (domestic, with RF)', year: 2024 },
    flight_short_economy: { value: 0.15102, unit: 'passenger-km', source: DESNZ + ' (short-haul economy, with RF)', year: 2024 },
    flight_short_business: { value: 0.22652, unit: 'passenger-km', source: DESNZ + ' (short-haul business, with RF)', year: 2024 },
    flight_long_economy: { value: 0.14787, unit: 'passenger-km', source: DESNZ + ' (long-haul economy, with RF)', year: 2024 },
    flight_long_premium: { value: 0.23659, unit: 'passenger-km', source: DESNZ + ' (long-haul premium economy, with RF)', year: 2024 },
    flight_long_business: { value: 0.42882, unit: 'passenger-km', source: DESNZ + ' (long-haul business, with RF)', year: 2024 },
    flight_long_first: { value: 0.59147, unit: 'passenger-km', source: DESNZ + ' (long-haul first, with RF)', year: 2024 },
    rail_national: { value: 0.03546, unit: 'passenger-km', source: DESNZ + ' (national rail)', year: 2024 },
    rail_international: { value: 0.00446, unit: 'passenger-km', source: DESNZ + ' (international rail)', year: 2024 },
    light_rail: { value: 0.0286, unit: 'passenger-km', source: DESNZ + ' (light rail and tram)', year: 2024 },
    coach: { value: 0.02733, unit: 'passenger-km', source: DESNZ + ' (coach)', year: 2024 },
    bus: { value: 0.10846, unit: 'passenger-km', source: DESNZ + ' (average local bus)', year: 2024 },
    minibus_taxi: { value: 0.0629, unit: 'passenger-km', source: 'Derived: DESNZ diesel van per km / 12 passengers', year: 2024 },
    taxi: { value: 0.14861, unit: 'passenger-km', source: DESNZ + ' (regular taxi)', year: 2024 },
    car_petrol: { value: 0.16391, unit: 'vehicle-km', source: DESNZ + ' (average petrol car)', year: 2024 },
    car_diesel: { value: 0.17048, unit: 'vehicle-km', source: DESNZ + ' (average diesel car)', year: 2024 },
    car_hybrid: { value: 0.12, unit: 'vehicle-km', source: DESNZ + ' (average hybrid car)', year: 2024 },
    car_unknown: { value: 0.16844, unit: 'vehicle-km', source: DESNZ + ' (average car, unknown fuel)', year: 2024 },
    motorbike: { value: 0.11367, unit: 'vehicle-km', source: DESNZ + ' (average motorbike)', year: 2024 },
    walk_cycle: { value: 0, unit: 'passenger-km', source: 'Zero direct emissions', year: 2024 },
  } as Record<string, Factor>,

  /** Electric car consumption, kWh per km (multiplied by the grid factor of the event country). */
  evKwhPerKm: 0.18,

  /** Hotel stay, kg CO2e per room-night, by country. */
  hotel: {
    ZA: { value: 44.4, unit: 'room-night', source: DESNZ + ' (hotel stay, South Africa)', year: 2024 },
    GB: { value: 10.4, unit: 'room-night', source: DESNZ + ' (hotel stay, UK)', year: 2024 },
    US: { value: 16.1, unit: 'room-night', source: DESNZ + ' (hotel stay, USA)', year: 2024 },
    DE: { value: 13.2, unit: 'room-night', source: DESNZ + ' (hotel stay, Germany)', year: 2024 },
    FR: { value: 6.4, unit: 'room-night', source: DESNZ + ' (hotel stay, France)', year: 2024 },
    NL: { value: 11.6, unit: 'room-night', source: DESNZ + ' (hotel stay, Netherlands)', year: 2024 },
    ES: { value: 7.0, unit: 'room-night', source: DESNZ + ' (hotel stay, Spain)', year: 2024 },
    AE: { value: 52.5, unit: 'room-night', source: DESNZ + ' (hotel stay, UAE)', year: 2024 },
    WORLD: { value: 20.6, unit: 'room-night', source: 'Cornell Hotel Sustainability Benchmarking (global median)', year: 2024 },
  } as Record<string, Factor>,

  /** Food, kg CO2e per meal served. */
  meal: {
    beef: { value: 7.0, unit: 'meal', source: 'Poore & Nemecek 2018; Scarborough et al. 2023 (per-meal estimate)', year: 2023 },
    other_meat: { value: 3.0, unit: 'meal', source: 'Poore & Nemecek 2018; Scarborough et al. 2023 (per-meal estimate)', year: 2023 },
    fish: { value: 2.5, unit: 'meal', source: 'Poore & Nemecek 2018; Scarborough et al. 2023 (per-meal estimate)', year: 2023 },
    vegetarian: { value: 1.7, unit: 'meal', source: 'Poore & Nemecek 2018; Scarborough et al. 2023 (per-meal estimate)', year: 2023 },
    vegan: { value: 1.1, unit: 'meal', source: 'Poore & Nemecek 2018; Scarborough et al. 2023 (per-meal estimate)', year: 2023 },
    snack: { value: 0.5, unit: 'serving', source: 'Per-serving estimate (tea break / snack)', year: 2023 },
  } as Record<string, Factor>,

  /** Drinks, kg CO2e per serving. */
  drink: {
    hot: { value: 0.15, unit: 'serving', source: 'Per-serving estimate (tea/coffee with milk)', year: 2023 },
    soft: { value: 0.2, unit: 'serving', source: 'Per-serving estimate (330 ml soft drink/juice)', year: 2023 },
    alcoholic: { value: 0.6, unit: 'serving', source: 'Per-serving estimate (beer/wine)', year: 2023 },
    bottled_water: { value: 0.15, unit: 'serving', source: 'Per-serving estimate (500 ml PET bottle)', year: 2023 },
  } as Record<string, Factor>,

  /** Materials, kg CO2e per kg of material (primary production). */
  material: {
    paper: { value: 0.919, unit: 'kg', source: DESNZ + ' (paper and board, primary)', year: 2024 },
    paper_recycled: { value: 0.739, unit: 'kg', source: DESNZ + ' (paper and board, closed-loop)', year: 2024 },
    plastic: { value: 3.116, unit: 'kg', source: DESNZ + ' (plastics, average)', year: 2024 },
    pvc_vinyl: { value: 3.1, unit: 'kg', source: DESNZ + ' (plastics, average) – PVC banners/vinyl', year: 2024 },
    textile: { value: 22.3, unit: 'kg', source: DESNZ + ' (clothing/textiles)', year: 2024 },
    timber: { value: 0.31, unit: 'kg', source: DESNZ + ' (wood)', year: 2024 },
    aluminium: { value: 9.1, unit: 'kg', source: DESNZ + ' (aluminium cans and foil, primary)', year: 2024 },
    steel: { value: 1.8, unit: 'kg', source: DESNZ + ' (metal: steel)', year: 2024 },
    glass: { value: 1.4, unit: 'kg', source: DESNZ + ' (glass)', year: 2024 },
    electronics: { value: 25, unit: 'kg', source: 'Estimate for small electronic merchandise', year: 2024 },
  } as Record<string, Factor>,

  /** Freight, kg CO2e per tonne-km. */
  freight: {
    hgv: { value: 0.107, unit: 'tonne-km', source: DESNZ + ' (HGV, all, average laden)', year: 2024 },
    van: { value: 0.60, unit: 'tonne-km', source: DESNZ + ' (average van)', year: 2024 },
    rail: { value: 0.028, unit: 'tonne-km', source: DESNZ + ' (freight train)', year: 2024 },
    sea: { value: 0.016, unit: 'tonne-km', source: DESNZ + ' (container ship, average)', year: 2024 },
    air: { value: 1.13, unit: 'tonne-km', source: DESNZ + ' (long-haul air freight, with RF)', year: 2024 },
  } as Record<string, Factor>,

  /** Waste treatment, kg CO2e per kg. */
  waste: {
    landfill_general: { value: 0.467, unit: 'kg', source: DESNZ + ' (commercial & industrial waste to landfill)', year: 2024 },
    landfill_food: { value: 0.627, unit: 'kg', source: DESNZ + ' (food waste to landfill)', year: 2024 },
    recycling: { value: 0.021, unit: 'kg', source: DESNZ + ' (closed-loop recycling, average)', year: 2024 },
    composting: { value: 0.009, unit: 'kg', source: DESNZ + ' (composting)', year: 2024 },
    anaerobic_digestion: { value: 0.009, unit: 'kg', source: DESNZ + ' (anaerobic digestion)', year: 2024 },
    incineration: { value: 0.021, unit: 'kg', source: DESNZ + ' (combustion with energy recovery)', year: 2024 },
    donation: { value: 0, unit: 'kg', source: 'Food redistributed for consumption', year: 2024 },
  } as Record<string, Factor>,

  /** Water supply and treatment, kg CO2e per m3. */
  water: { value: 0.421, unit: 'm3', source: DESNZ + ' (water supply 0.149 + treatment 0.272)', year: 2024 } as Factor,

  /** Video streaming, kg CO2e per viewer-hour. */
  streaming: { value: 0.055, unit: 'viewer-hour', source: 'Carbon Trust (2021), video streaming in Europe', year: 2021 } as Factor,
} as const;

/**
 * DESNZ applies a 1.9 multiplier to the CO2 from flights to estimate the extra warming
 * of high-altitude emissions. Used to show flight emissions without that effect.
 */
export const RF_UPLIFT = 1.9;

export function gridFactor(country?: string): Factor & { country: string } {
  const code = (country || '').toUpperCase();
  const f = FACTOR_SET.grid[code];
  return f ? { ...f, country: code } : { ...FACTOR_SET.grid.WORLD, country: 'WORLD' };
}

export function hotelFactor(country?: string): Factor & { country: string } {
  const code = (country || '').toUpperCase();
  const f = FACTOR_SET.hotel[code];
  return f ? { ...f, country: code } : { ...FACTOR_SET.hotel.WORLD, country: 'WORLD' };
}

/** Countries with a specific grid factor, for form dropdowns. */
export const GRID_COUNTRIES = Object.keys(FACTOR_SET.grid).filter((c) => c !== 'WORLD');
