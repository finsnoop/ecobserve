/**
 * Versioned emission-factor library (production plan P1-01).
 *
 * Every calculation stores FACTOR_SET.version, so a saved result can be traced to the
 * factors it used. To update factors: change the values, bump the version, and add a row to
 * the methodology revision history (CALCULATOR_METHODOLOGY.md §0.10 and §9).
 *
 * Set 2026.2 (reviewed 21 Nov 2026) – every value below was taken from the named source file:
 *  - UK DESNZ "Greenhouse gas reporting: conversion factors 2025", flat file v1 (June 2025)
 *    https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2025
 *  - Electricity: carbon intensity of electricity generation, Our World in Data energy dataset
 *    (Ember and Energy Institute), latest year available per country
 *    https://github.com/owid/energy-data
 *  - Food: Scarborough et al. (2023) Nature Food 4:565–574, Table 2, converted to CO2e with
 *    IPCC AR6 GWP100 (CH4 27.0, N2O 273) and divided by three meals per day
 *  - Streaming: Carbon Trust (2021) "Carbon impact of video streaming", Europe average
 * Values marked "EcobServe assumption" are not from a published source and are labelled so
 * in reports.
 *
 * (Set 2026.1 contained unreviewed approximations and was never released.)
 *
 * Must stay free of Node- and browser-specific imports (shared with the frontend).
 */

export interface Factor {
  /** kg CO2e per unit */
  value: number;
  unit: string;
  source: string;
  year: number;
  /** Flights only: the same factor without the high-altitude warming uplift. */
  valueWithoutRF?: number;
}

const DESNZ = 'UK DESNZ GHG conversion factors 2025';
const OWID = 'Ember/Energy Institute via Our World in Data – carbon intensity of electricity generation';
const SCARB = 'Scarborough et al. 2023 (Nature Food), Table 2, AR6 GWP100, per meal = daily diet / 3';
const ASSUMPTION = 'EcobServe assumption';

export const FACTOR_SET = {
  version: '2026.2',
  reviewed: true,
  reviewedOn: '2026-11-21',

  /** Grid electricity, kg CO2e per kWh, by ISO 3166 alpha-2 country code. */
  grid: {
    AF: { value: 0.131, unit: 'kWh', source: OWID, year: 2024 }, // Afghanistan
    AL: { value: 0.025, unit: 'kWh', source: OWID, year: 2024 }, // Albania
    DZ: { value: 0.633, unit: 'kWh', source: OWID, year: 2024 }, // Algeria
    AS: { value: 0.611, unit: 'kWh', source: OWID, year: 2024 }, // American Samoa
    AO: { value: 0.185, unit: 'kWh', source: OWID, year: 2024 }, // Angola
    AG: { value: 0.595, unit: 'kWh', source: OWID, year: 2024 }, // Antigua and Barbuda
    AR: { value: 0.346, unit: 'kWh', source: OWID, year: 2025 }, // Argentina
    AM: { value: 0.212, unit: 'kWh', source: OWID, year: 2025 }, // Armenia
    AW: { value: 0.55, unit: 'kWh', source: OWID, year: 2024 }, // Aruba
    AU: { value: 0.525, unit: 'kWh', source: OWID, year: 2025 }, // Australia
    AT: { value: 0.117, unit: 'kWh', source: OWID, year: 2025 }, // Austria
    AZ: { value: 0.632, unit: 'kWh', source: OWID, year: 2025 }, // Azerbaijan
    BS: { value: 0.653, unit: 'kWh', source: OWID, year: 2024 }, // Bahamas
    BH: { value: 0.902, unit: 'kWh', source: OWID, year: 2024 }, // Bahrain
    BD: { value: 0.696, unit: 'kWh', source: OWID, year: 2025 }, // Bangladesh
    BB: { value: 0.595, unit: 'kWh', source: OWID, year: 2024 }, // Barbados
    BY: { value: 0.309, unit: 'kWh', source: OWID, year: 2025 }, // Belarus
    BE: { value: 0.15, unit: 'kWh', source: OWID, year: 2025 }, // Belgium
    BZ: { value: 0.17, unit: 'kWh', source: OWID, year: 2024 }, // Belize
    BJ: { value: 0.584, unit: 'kWh', source: OWID, year: 2024 }, // Benin
    BM: { value: 0.639, unit: 'kWh', source: OWID, year: 2024 }, // Bermuda
    BT: { value: 0.024, unit: 'kWh', source: OWID, year: 2024 }, // Bhutan
    BO: { value: 0.481, unit: 'kWh', source: OWID, year: 2025 }, // Bolivia
    BA: { value: 0.571, unit: 'kWh', source: OWID, year: 2025 }, // Bosnia and Herzegovina
    BW: { value: 0.851, unit: 'kWh', source: OWID, year: 2024 }, // Botswana
    BR: { value: 0.11, unit: 'kWh', source: OWID, year: 2025 }, // Brazil
    VG: { value: 0.647, unit: 'kWh', source: OWID, year: 2023 }, // British Virgin Islands
    BN: { value: 0.892, unit: 'kWh', source: OWID, year: 2024 }, // Brunei
    BG: { value: 0.276, unit: 'kWh', source: OWID, year: 2025 }, // Bulgaria
    BF: { value: 0.562, unit: 'kWh', source: OWID, year: 2024 }, // Burkina Faso
    BI: { value: 0.184, unit: 'kWh', source: OWID, year: 2024 }, // Burundi
    KH: { value: 0.499, unit: 'kWh', source: OWID, year: 2025 }, // Cambodia
    CM: { value: 0.226, unit: 'kWh', source: OWID, year: 2024 }, // Cameroon
    CA: { value: 0.191, unit: 'kWh', source: OWID, year: 2025 }, // Canada
    CV: { value: 0.462, unit: 'kWh', source: OWID, year: 2024 }, // Cape Verde
    KY: { value: 0.634, unit: 'kWh', source: OWID, year: 2024 }, // Cayman Islands
    CF: { value: 0.0, unit: 'kWh', source: OWID, year: 2023 }, // Central African Republic
    TD: { value: 0.622, unit: 'kWh', source: OWID, year: 2024 }, // Chad
    CL: { value: 0.289, unit: 'kWh', source: OWID, year: 2025 }, // Chile
    CN: { value: 0.525, unit: 'kWh', source: OWID, year: 2025 }, // China
    CO: { value: 0.187, unit: 'kWh', source: OWID, year: 2025 }, // Colombia
    KM: { value: 0.643, unit: 'kWh', source: OWID, year: 2023 }, // Comoros
    CG: { value: 0.716, unit: 'kWh', source: OWID, year: 2024 }, // Congo
    CK: { value: 0.25, unit: 'kWh', source: OWID, year: 2024 }, // Cook Islands
    CR: { value: 0.024, unit: 'kWh', source: OWID, year: 2025 }, // Costa Rica
    CI: { value: 0.405, unit: 'kWh', source: OWID, year: 2024 }, // Cote d'Ivoire
    HR: { value: 0.159, unit: 'kWh', source: OWID, year: 2025 }, // Croatia
    CU: { value: 0.643, unit: 'kWh', source: OWID, year: 2024 }, // Cuba
    CY: { value: 0.489, unit: 'kWh', source: OWID, year: 2025 }, // Cyprus
    CZ: { value: 0.401, unit: 'kWh', source: OWID, year: 2025 }, // Czechia
    CD: { value: 0.028, unit: 'kWh', source: OWID, year: 2024 }, // Democratic Republic of Congo
    DK: { value: 0.114, unit: 'kWh', source: OWID, year: 2025 }, // Denmark
    DJ: { value: 0.45, unit: 'kWh', source: OWID, year: 2024 }, // Djibouti
    DM: { value: 0.6, unit: 'kWh', source: OWID, year: 2023 }, // Dominica
    DO: { value: 0.537, unit: 'kWh', source: OWID, year: 2025 }, // Dominican Republic
    TL: { value: 0.667, unit: 'kWh', source: OWID, year: 2024 }, // East Timor
    EC: { value: 0.159, unit: 'kWh', source: OWID, year: 2025 }, // Ecuador
    EG: { value: 0.563, unit: 'kWh', source: OWID, year: 2025 }, // Egypt
    SV: { value: 0.139, unit: 'kWh', source: OWID, year: 2025 }, // El Salvador
    GQ: { value: 0.644, unit: 'kWh', source: OWID, year: 2024 }, // Equatorial Guinea
    ER: { value: 0.578, unit: 'kWh', source: OWID, year: 2024 }, // Eritrea
    EE: { value: 0.319, unit: 'kWh', source: OWID, year: 2025 }, // Estonia
    SZ: { value: 0.131, unit: 'kWh', source: OWID, year: 2024 }, // Eswatini
    ET: { value: 0.023, unit: 'kWh', source: OWID, year: 2025 }, // Ethiopia
    FK: { value: 1.0, unit: 'kWh', source: OWID, year: 2023 }, // Falkland Islands
    FO: { value: 0.347, unit: 'kWh', source: OWID, year: 2023 }, // Faroe Islands
    FJ: { value: 0.278, unit: 'kWh', source: OWID, year: 2024 }, // Fiji
    FI: { value: 0.057, unit: 'kWh', source: OWID, year: 2025 }, // Finland
    FR: { value: 0.041, unit: 'kWh', source: OWID, year: 2025 }, // France
    GF: { value: 0.245, unit: 'kWh', source: OWID, year: 2023 }, // French Guiana
    PF: { value: 0.431, unit: 'kWh', source: OWID, year: 2024 }, // French Polynesia
    GA: { value: 0.523, unit: 'kWh', source: OWID, year: 2024 }, // Gabon
    GM: { value: 0.667, unit: 'kWh', source: OWID, year: 2024 }, // Gambia
    GE: { value: 0.146, unit: 'kWh', source: OWID, year: 2025 }, // Georgia
    DE: { value: 0.33, unit: 'kWh', source: OWID, year: 2025 }, // Germany
    GH: { value: 0.469, unit: 'kWh', source: OWID, year: 2024 }, // Ghana
    GI: { value: 0.591, unit: 'kWh', source: OWID, year: 2024 }, // Gibraltar
    GR: { value: 0.315, unit: 'kWh', source: OWID, year: 2025 }, // Greece
    GL: { value: 0.15, unit: 'kWh', source: OWID, year: 2024 }, // Greenland
    GD: { value: 0.667, unit: 'kWh', source: OWID, year: 2024 }, // Grenada
    GP: { value: 0.497, unit: 'kWh', source: OWID, year: 2023 }, // Guadeloupe
    GU: { value: 0.608, unit: 'kWh', source: OWID, year: 2024 }, // Guam
    GT: { value: 0.301, unit: 'kWh', source: OWID, year: 2024 }, // Guatemala
    GN: { value: 0.181, unit: 'kWh', source: OWID, year: 2024 }, // Guinea
    GW: { value: 0.625, unit: 'kWh', source: OWID, year: 2024 }, // Guinea-Bissau
    GY: { value: 0.645, unit: 'kWh', source: OWID, year: 2024 }, // Guyana
    HT: { value: 0.535, unit: 'kWh', source: OWID, year: 2024 }, // Haiti
    HN: { value: 0.322, unit: 'kWh', source: OWID, year: 2024 }, // Honduras
    HK: { value: 0.675, unit: 'kWh', source: OWID, year: 2024 }, // Hong Kong
    HU: { value: 0.163, unit: 'kWh', source: OWID, year: 2025 }, // Hungary
    IS: { value: 0.028, unit: 'kWh', source: OWID, year: 2024 }, // Iceland
    IN: { value: 0.67, unit: 'kWh', source: OWID, year: 2025 }, // India
    ID: { value: 0.68, unit: 'kWh', source: OWID, year: 2024 }, // Indonesia
    IR: { value: 0.66, unit: 'kWh', source: OWID, year: 2025 }, // Iran
    IQ: { value: 0.683, unit: 'kWh', source: OWID, year: 2024 }, // Iraq
    IE: { value: 0.257, unit: 'kWh', source: OWID, year: 2025 }, // Ireland
    IL: { value: 0.493, unit: 'kWh', source: OWID, year: 2025 }, // Israel
    IT: { value: 0.285, unit: 'kWh', source: OWID, year: 2025 }, // Italy
    JM: { value: 0.563, unit: 'kWh', source: OWID, year: 2024 }, // Jamaica
    JP: { value: 0.477, unit: 'kWh', source: OWID, year: 2025 }, // Japan
    JO: { value: 0.53, unit: 'kWh', source: OWID, year: 2024 }, // Jordan
    KZ: { value: 0.805, unit: 'kWh', source: OWID, year: 2025 }, // Kazakhstan
    KE: { value: 0.095, unit: 'kWh', source: OWID, year: 2025 }, // Kenya
    KI: { value: 0.5, unit: 'kWh', source: OWID, year: 2024 }, // Kiribati
    KW: { value: 0.635, unit: 'kWh', source: OWID, year: 2025 }, // Kuwait
    KG: { value: 0.153, unit: 'kWh', source: OWID, year: 2025 }, // Kyrgyzstan
    LA: { value: 0.232, unit: 'kWh', source: OWID, year: 2024 }, // Laos
    LV: { value: 0.139, unit: 'kWh', source: OWID, year: 2025 }, // Latvia
    LB: { value: 0.39, unit: 'kWh', source: OWID, year: 2024 }, // Lebanon
    LS: { value: 0.021, unit: 'kWh', source: OWID, year: 2022 }, // Lesotho
    LR: { value: 0.316, unit: 'kWh', source: OWID, year: 2024 }, // Liberia
    LY: { value: 0.827, unit: 'kWh', source: OWID, year: 2024 }, // Libya
    LT: { value: 0.138, unit: 'kWh', source: OWID, year: 2025 }, // Lithuania
    LU: { value: 0.123, unit: 'kWh', source: OWID, year: 2025 }, // Luxembourg
    MO: { value: 0.474, unit: 'kWh', source: OWID, year: 2024 }, // Macao
    MG: { value: 0.432, unit: 'kWh', source: OWID, year: 2024 }, // Madagascar
    MW: { value: 0.055, unit: 'kWh', source: OWID, year: 2024 }, // Malawi
    MY: { value: 0.602, unit: 'kWh', source: OWID, year: 2025 }, // Malaysia
    MV: { value: 0.612, unit: 'kWh', source: OWID, year: 2024 }, // Maldives
    ML: { value: 0.539, unit: 'kWh', source: OWID, year: 2024 }, // Mali
    MT: { value: 0.484, unit: 'kWh', source: OWID, year: 2025 }, // Malta
    MQ: { value: 0.53, unit: 'kWh', source: OWID, year: 2023 }, // Martinique
    MR: { value: 0.512, unit: 'kWh', source: OWID, year: 2024 }, // Mauritania
    MU: { value: 0.642, unit: 'kWh', source: OWID, year: 2024 }, // Mauritius
    MX: { value: 0.474, unit: 'kWh', source: OWID, year: 2025 }, // Mexico
    MD: { value: 0.633, unit: 'kWh', source: OWID, year: 2025 }, // Moldova
    MN: { value: 0.816, unit: 'kWh', source: OWID, year: 2025 }, // Mongolia
    ME: { value: 0.264, unit: 'kWh', source: OWID, year: 2025 }, // Montenegro
    MS: { value: 1.0, unit: 'kWh', source: OWID, year: 2024 }, // Montserrat
    MA: { value: 0.596, unit: 'kWh', source: OWID, year: 2025 }, // Morocco
    MZ: { value: 0.129, unit: 'kWh', source: OWID, year: 2024 }, // Mozambique
    MM: { value: 0.503, unit: 'kWh', source: OWID, year: 2024 }, // Myanmar
    NA: { value: 0.049, unit: 'kWh', source: OWID, year: 2024 }, // Namibia
    NR: { value: 0.6, unit: 'kWh', source: OWID, year: 2024 }, // Nauru
    NP: { value: 0.024, unit: 'kWh', source: OWID, year: 2024 }, // Nepal
    NL: { value: 0.254, unit: 'kWh', source: OWID, year: 2025 }, // Netherlands
    NC: { value: 0.561, unit: 'kWh', source: OWID, year: 2024 }, // New Caledonia
    NZ: { value: 0.093, unit: 'kWh', source: OWID, year: 2025 }, // New Zealand
    NI: { value: 0.301, unit: 'kWh', source: OWID, year: 2024 }, // Nicaragua
    NE: { value: 0.674, unit: 'kWh', source: OWID, year: 2024 }, // Niger
    NG: { value: 0.456, unit: 'kWh', source: OWID, year: 2025 }, // Nigeria
    KP: { value: 0.341, unit: 'kWh', source: OWID, year: 2024 }, // North Korea
    MK: { value: 0.441, unit: 'kWh', source: OWID, year: 2025 }, // North Macedonia
    NO: { value: 0.028, unit: 'kWh', source: OWID, year: 2025 }, // Norway
    OM: { value: 0.544, unit: 'kWh', source: OWID, year: 2025 }, // Oman
    PK: { value: 0.347, unit: 'kWh', source: OWID, year: 2025 }, // Pakistan
    PS: { value: 0.414, unit: 'kWh', source: OWID, year: 2024 }, // Palestine
    PA: { value: 0.221, unit: 'kWh', source: OWID, year: 2024 }, // Panama
    PG: { value: 0.514, unit: 'kWh', source: OWID, year: 2024 }, // Papua New Guinea
    PY: { value: 0.025, unit: 'kWh', source: OWID, year: 2025 }, // Paraguay
    PE: { value: 0.238, unit: 'kWh', source: OWID, year: 2025 }, // Peru
    PH: { value: 0.588, unit: 'kWh', source: OWID, year: 2025 }, // Philippines
    PL: { value: 0.589, unit: 'kWh', source: OWID, year: 2025 }, // Poland
    PT: { value: 0.128, unit: 'kWh', source: OWID, year: 2025 }, // Portugal
    PR: { value: 0.655, unit: 'kWh', source: OWID, year: 2025 }, // Puerto Rico
    QA: { value: 0.582, unit: 'kWh', source: OWID, year: 2025 }, // Qatar
    RE: { value: 0.394, unit: 'kWh', source: OWID, year: 2023 }, // Reunion
    RO: { value: 0.251, unit: 'kWh', source: OWID, year: 2025 }, // Romania
    RU: { value: 0.45, unit: 'kWh', source: OWID, year: 2025 }, // Russia
    RW: { value: 0.354, unit: 'kWh', source: OWID, year: 2024 }, // Rwanda
    SH: { value: 1.0, unit: 'kWh', source: OWID, year: 2023 }, // Saint Helena
    KN: { value: 0.609, unit: 'kWh', source: OWID, year: 2024 }, // Saint Kitts and Nevis
    LC: { value: 0.65, unit: 'kWh', source: OWID, year: 2024 }, // Saint Lucia
    PM: { value: 0.6, unit: 'kWh', source: OWID, year: 2023 }, // Saint Pierre and Miquelon
    VC: { value: 0.6, unit: 'kWh', source: OWID, year: 2024 }, // Saint Vincent and the Grenadines
    WS: { value: 0.375, unit: 'kWh', source: OWID, year: 2024 }, // Samoa
    ST: { value: 0.556, unit: 'kWh', source: OWID, year: 2023 }, // Sao Tome and Principe
    SA: { value: 0.692, unit: 'kWh', source: OWID, year: 2024 }, // Saudi Arabia
    SN: { value: 0.54, unit: 'kWh', source: OWID, year: 2024 }, // Senegal
    RS: { value: 0.696, unit: 'kWh', source: OWID, year: 2025 }, // Serbia
    SC: { value: 0.556, unit: 'kWh', source: OWID, year: 2024 }, // Seychelles
    SL: { value: 0.048, unit: 'kWh', source: OWID, year: 2024 }, // Sierra Leone
    SG: { value: 0.497, unit: 'kWh', source: OWID, year: 2025 }, // Singapore
    SK: { value: 0.095, unit: 'kWh', source: OWID, year: 2025 }, // Slovakia
    SI: { value: 0.183, unit: 'kWh', source: OWID, year: 2025 }, // Slovenia
    SB: { value: 0.636, unit: 'kWh', source: OWID, year: 2024 }, // Solomon Islands
    SO: { value: 0.512, unit: 'kWh', source: OWID, year: 2024 }, // Somalia
    ZA: { value: 0.699, unit: 'kWh', source: OWID, year: 2025 }, // South Africa
    KR: { value: 0.417, unit: 'kWh', source: OWID, year: 2025 }, // South Korea
    SS: { value: 0.643, unit: 'kWh', source: OWID, year: 2024 }, // South Sudan
    ES: { value: 0.154, unit: 'kWh', source: OWID, year: 2025 }, // Spain
    LK: { value: 0.329, unit: 'kWh', source: OWID, year: 2025 }, // Sri Lanka
    SD: { value: 0.154, unit: 'kWh', source: OWID, year: 2024 }, // Sudan
    SR: { value: 0.322, unit: 'kWh', source: OWID, year: 2024 }, // Suriname
    SE: { value: 0.035, unit: 'kWh', source: OWID, year: 2025 }, // Sweden
    CH: { value: 0.039, unit: 'kWh', source: OWID, year: 2025 }, // Switzerland
    SY: { value: 0.706, unit: 'kWh', source: OWID, year: 2024 }, // Syria
    TW: { value: 0.633, unit: 'kWh', source: OWID, year: 2025 }, // Taiwan
    TJ: { value: 0.073, unit: 'kWh', source: OWID, year: 2025 }, // Tajikistan
    TZ: { value: 0.345, unit: 'kWh', source: OWID, year: 2024 }, // Tanzania
    TH: { value: 0.546, unit: 'kWh', source: OWID, year: 2025 }, // Thailand
    TG: { value: 0.423, unit: 'kWh', source: OWID, year: 2024 }, // Togo
    TO: { value: 0.571, unit: 'kWh', source: OWID, year: 2024 }, // Tonga
    TT: { value: 0.682, unit: 'kWh', source: OWID, year: 2024 }, // Trinidad and Tobago
    TN: { value: 0.56, unit: 'kWh', source: OWID, year: 2025 }, // Tunisia
    TR: { value: 0.475, unit: 'kWh', source: OWID, year: 2025 }, // Turkey
    TM: { value: 1.306, unit: 'kWh', source: OWID, year: 2024 }, // Turkmenistan
    TC: { value: 0.63, unit: 'kWh', source: OWID, year: 2024 }, // Turks and Caicos Islands
    UG: { value: 0.059, unit: 'kWh', source: OWID, year: 2024 }, // Uganda
    UA: { value: 0.25, unit: 'kWh', source: OWID, year: 2022 }, // Ukraine
    AE: { value: 0.468, unit: 'kWh', source: OWID, year: 2024 }, // United Arab Emirates
    GB: { value: 0.217, unit: 'kWh', source: OWID, year: 2025 }, // United Kingdom
    US: { value: 0.384, unit: 'kWh', source: OWID, year: 2025 }, // United States
    VI: { value: 0.632, unit: 'kWh', source: OWID, year: 2023 }, // United States Virgin Islands
    UY: { value: 0.08, unit: 'kWh', source: OWID, year: 2025 }, // Uruguay
    UZ: { value: 1.0, unit: 'kWh', source: OWID, year: 2025 }, // Uzbekistan
    VU: { value: 0.5, unit: 'kWh', source: OWID, year: 2023 }, // Vanuatu
    VE: { value: 0.086, unit: 'kWh', source: OWID, year: 2024 }, // Venezuela
    VN: { value: 0.461, unit: 'kWh', source: OWID, year: 2025 }, // Vietnam
    YE: { value: 0.592, unit: 'kWh', source: OWID, year: 2024 }, // Yemen
    ZM: { value: 0.12, unit: 'kWh', source: OWID, year: 2024 }, // Zambia
    ZW: { value: 0.384, unit: 'kWh', source: OWID, year: 2024 }, // Zimbabwe
    WORLD: { value: 0.458, unit: 'kWh', source: OWID + ' – World', year: 2025 },
  } as Record<string, Factor>,

  /** Fuels burned on site. */
  fuel: {
    diesel_litre: { value: 2.66155, unit: 'litre', source: DESNZ + ' – diesel (100% mineral)', year: 2025 },
    petrol_litre: { value: 2.33984, unit: 'litre', source: DESNZ + ' – petrol (100% mineral)', year: 2025 },
    lpg_litre: { value: 1.55713, unit: 'litre', source: DESNZ + ' – LPG', year: 2025 },
    natural_gas_kwh: { value: 0.18296, unit: 'kWh (gross CV)', source: DESNZ + ' – natural gas', year: 2025 },
  } as Record<string, Factor>,

  /**
   * Passenger transport. Flights include the high-altitude warming uplift (DESNZ "with RF");
   * valueWithoutRF is the DESNZ "without RF" figure. Cars and motorbikes are per vehicle-km.
   */
  travel: {
    flight_domestic: { value: 0.22928, valueWithoutRF: 0.13552, unit: 'passenger-km', source: DESNZ + ' – domestic flight, average passenger', year: 2025 },
    flight_short_economy: { value: 0.12576, valueWithoutRF: 0.07435, unit: 'passenger-km', source: DESNZ + ' – short-haul, economy', year: 2025 },
    flight_short_business: { value: 0.18863, valueWithoutRF: 0.11152, unit: 'passenger-km', source: DESNZ + ' – short-haul, business', year: 2025 },
    flight_long_economy: { value: 0.11704, valueWithoutRF: 0.06926, unit: 'passenger-km', source: DESNZ + ' – long-haul, economy', year: 2025 },
    flight_long_premium: { value: 0.18726, valueWithoutRF: 0.11081, unit: 'passenger-km', source: DESNZ + ' – long-haul, premium economy', year: 2025 },
    flight_long_business: { value: 0.3394, valueWithoutRF: 0.20083, unit: 'passenger-km', source: DESNZ + ' – long-haul, business', year: 2025 },
    flight_long_first: { value: 0.46814, valueWithoutRF: 0.27701, unit: 'passenger-km', source: DESNZ + ' – long-haul, first', year: 2025 },
    rail_national: { value: 0.03546, unit: 'passenger-km', source: DESNZ + ' – national rail', year: 2025 },
    rail_international: { value: 0.00446, unit: 'passenger-km', source: DESNZ + ' – international rail', year: 2025 },
    light_rail: { value: 0.0286, unit: 'passenger-km', source: DESNZ + ' – light rail and tram', year: 2025 },
    coach: { value: 0.02776, unit: 'passenger-km', source: DESNZ + ' – coach', year: 2025 },
    bus: { value: 0.10385, unit: 'passenger-km', source: DESNZ + ' – average local bus', year: 2025 },
    minibus_taxi: { value: 0.0213, unit: 'passenger-km', source: 'Derived: ' + DESNZ + ' average diesel van 0.25561 kg/km ÷ 12 passengers (' + ASSUMPTION + ' on occupancy)', year: 2025 },
    taxi: { value: 0.14861, unit: 'passenger-km', source: DESNZ + ' – regular taxi', year: 2025 },
    car_petrol: { value: 0.16272, unit: 'vehicle-km', source: DESNZ + ' – average car, petrol', year: 2025 },
    car_diesel: { value: 0.17304, unit: 'vehicle-km', source: DESNZ + ' – average car, diesel', year: 2025 },
    car_hybrid: { value: 0.12825, unit: 'vehicle-km', source: DESNZ + ' – average car, hybrid', year: 2025 },
    car_unknown: { value: 0.16725, unit: 'vehicle-km', source: DESNZ + ' – average car, unknown fuel', year: 2025 },
    motorbike: { value: 0.11367, unit: 'vehicle-km', source: DESNZ + ' – average motorbike', year: 2025 },
    walk_cycle: { value: 0, unit: 'passenger-km', source: 'No direct emissions', year: 2025 },
  } as Record<string, Factor>,

  /** Electric car consumption, kWh per km, multiplied by the event country's grid factor.
   *  Derived from DESNZ 2025: average BEV 0.03663 kg CO2e/km ÷ UK grid 0.177 kg/kWh. */
  evKwhPerKm: 0.207,

  /** Hotel stay, kg CO2e per room-night, by country (DESNZ "hotel stay"). */
  hotel: {
    AU: { value: 35, unit: 'room-night', source: DESNZ + ' – hotel stay, Australia', year: 2025 },
    BE: { value: 12.2, unit: 'room-night', source: DESNZ + ' – hotel stay, Belgium', year: 2025 },
    BR: { value: 8.7, unit: 'room-night', source: DESNZ + ' – hotel stay, Brazil', year: 2025 },
    CA: { value: 7.4, unit: 'room-night', source: DESNZ + ' – hotel stay, Canada', year: 2025 },
    CL: { value: 27.6, unit: 'room-night', source: DESNZ + ' – hotel stay, Chile', year: 2025 },
    CN: { value: 53.5, unit: 'room-night', source: DESNZ + ' – hotel stay, China', year: 2025 },
    CO: { value: 14.7, unit: 'room-night', source: DESNZ + ' – hotel stay, Colombia', year: 2025 },
    CR: { value: 4.7, unit: 'room-night', source: DESNZ + ' – hotel stay, Costa Rica', year: 2025 },
    EG: { value: 44.2, unit: 'room-night', source: DESNZ + ' – hotel stay, Egypt', year: 2025 },
    FR: { value: 6.7, unit: 'room-night', source: DESNZ + ' – hotel stay, France', year: 2025 },
    DE: { value: 13.2, unit: 'room-night', source: DESNZ + ' – hotel stay, Germany', year: 2025 },
    HK: { value: 51.5, unit: 'room-night', source: DESNZ + ' – hotel stay, Hong Kong, China', year: 2025 },
    IN: { value: 58.9, unit: 'room-night', source: DESNZ + ' – hotel stay, India', year: 2025 },
    ID: { value: 62.7, unit: 'room-night', source: DESNZ + ' – hotel stay, Indonesia', year: 2025 },
    IT: { value: 14.3, unit: 'room-night', source: DESNZ + ' – hotel stay, Italy', year: 2025 },
    JP: { value: 39, unit: 'room-night', source: DESNZ + ' – hotel stay, Japan', year: 2025 },
    JO: { value: 68.9, unit: 'room-night', source: DESNZ + ' – hotel stay, Jordan', year: 2025 },
    KR: { value: 55.8, unit: 'room-night', source: DESNZ + ' – hotel stay, Korea', year: 2025 },
    MY: { value: 61.5, unit: 'room-night', source: DESNZ + ' – hotel stay, Malaysia', year: 2025 },
    MV: { value: 152.2, unit: 'room-night', source: DESNZ + ' – hotel stay, Maldives', year: 2025 },
    MX: { value: 19.3, unit: 'room-night', source: DESNZ + ' – hotel stay, Mexico', year: 2025 },
    NL: { value: 14.8, unit: 'room-night', source: DESNZ + ' – hotel stay, Netherlands', year: 2025 },
    OM: { value: 90.3, unit: 'room-night', source: DESNZ + ' – hotel stay, Oman', year: 2025 },
    PH: { value: 54.3, unit: 'room-night', source: DESNZ + ' – hotel stay, Philippines', year: 2025 },
    PT: { value: 19, unit: 'room-night', source: DESNZ + ' – hotel stay, Portugal', year: 2025 },
    QA: { value: 86.2, unit: 'room-night', source: DESNZ + ' – hotel stay, Qatar', year: 2025 },
    RU: { value: 24.2, unit: 'room-night', source: DESNZ + ' – hotel stay, Russian Federation', year: 2025 },
    SA: { value: 106.4, unit: 'room-night', source: DESNZ + ' – hotel stay, Saudi Arabia', year: 2025 },
    SG: { value: 24.5, unit: 'room-night', source: DESNZ + ' – hotel stay, Singapore', year: 2025 },
    ZA: { value: 51.4, unit: 'room-night', source: DESNZ + ' – hotel stay, South Africa', year: 2025 },
    ES: { value: 7, unit: 'room-night', source: DESNZ + ' – hotel stay, Spain', year: 2025 },
    CH: { value: 6.6, unit: 'room-night', source: DESNZ + ' – hotel stay, Switzerland', year: 2025 },
    TH: { value: 43.4, unit: 'room-night', source: DESNZ + ' – hotel stay, Thailand', year: 2025 },
    TR: { value: 32.1, unit: 'room-night', source: DESNZ + ' – hotel stay, Turkey', year: 2025 },
    GB: { value: 10.4, unit: 'room-night', source: DESNZ + ' – hotel stay, UK', year: 2025 },
    AE: { value: 63.8, unit: 'room-night', source: DESNZ + ' – hotel stay, United Arab Emirates', year: 2025 },
    US: { value: 16.1, unit: 'room-night', source: DESNZ + ' – hotel stay, United States', year: 2025 },
    VN: { value: 38.5, unit: 'room-night', source: DESNZ + ' – hotel stay, Vietnam', year: 2025 },
    WORLD: { value: 32.1, unit: 'room-night', source: 'Derived: median of the 39 DESNZ 2025 country hotel factors', year: 2025 },
  } as Record<string, Factor>,

  /** Food, kg CO2e per meal. Diet-level figures include drinks, so drinks are not counted separately. */
  meal: {
    beef: { value: 3.25, unit: 'meal', source: SCARB + ' – high meat-eater diet (≥100 g meat/day): 9.76 kg/day', year: 2023 },
    other_meat: { value: 2.31, unit: 'meal', source: SCARB + ' – medium meat-eater diet: 6.92 kg/day', year: 2023 },
    fish: { value: 1.57, unit: 'meal', source: SCARB + ' – fish-eater diet: 4.72 kg/day', year: 2023 },
    vegetarian: { value: 1.38, unit: 'meal', source: SCARB + ' – vegetarian diet: 4.14 kg/day', year: 2023 },
    vegan: { value: 0.82, unit: 'meal', source: SCARB + ' – vegan diet: 2.47 kg/day', year: 2023 },
  } as Record<string, Factor>,

  /** Drinks are included in the diet-level meal factors; kept empty so old inputs still parse. */
  drink: {} as Record<string, Factor>,

  /** Materials, kg CO2e per kg (DESNZ "material use", primary material production; per tonne ÷ 1000). */
  material: {
    paper: { value: 1.34508, unit: 'kg', source: DESNZ + ' – paper and board: paper, primary', year: 2025 },
    plastic: { value: 3.1725, unit: 'kg', source: DESNZ + ' – plastics: average plastics, primary', year: 2025 },
    pvc_vinyl: { value: 3.1725, unit: 'kg', source: DESNZ + ' – plastics: average plastics, primary (used for PVC banners/vinyl)', year: 2025 },
    textile: { value: 22.31, unit: 'kg', source: DESNZ + ' – clothing, primary', year: 2025 },
    timber: { value: 0.2695, unit: 'kg', source: DESNZ + ' – wood, primary', year: 2025 },
    aluminium: { value: 9.1159, unit: 'kg', source: DESNZ + ' – aluminium cans and foil, primary', year: 2025 },
    steel: { value: 2.8639, unit: 'kg', source: DESNZ + ' – steel cans, primary', year: 2025 },
    glass: { value: 1.4028, unit: 'kg', source: DESNZ + ' – glass, primary', year: 2025 },
  } as Record<string, Factor>,

  /** Freight, kg CO2e per tonne-km. */
  freight: {
    hgv: { value: 0.10163, unit: 'tonne-km', source: DESNZ + ' – all HGVs (diesel), average laden', year: 2025 },
    van: { value: 0.6313, unit: 'tonne-km', source: DESNZ + ' – average van (diesel)', year: 2025 },
    rail: { value: 0.02779, unit: 'tonne-km', source: DESNZ + ' – freight train', year: 2025 },
    sea: { value: 0.01612, unit: 'tonne-km', source: DESNZ + ' – container ship, average', year: 2025 },
    air: { value: 0.89939, unit: 'tonne-km', source: DESNZ + ' – freight flight, long-haul, with RF', year: 2025 },
  } as Record<string, Factor>,

  /** Waste treatment, kg CO2e per kg (DESNZ "waste disposal", per tonne ÷ 1000). */
  waste: {
    landfill_general: { value: 0.52053, unit: 'kg', source: DESNZ + ' – commercial and industrial waste, landfill', year: 2025 },
    landfill_food: { value: 0.70031, unit: 'kg', source: DESNZ + ' – food and drink waste, landfill', year: 2025 },
    recycling: { value: 0.00469, unit: 'kg', source: DESNZ + ' – recycling (closed/open loop; collection only)', year: 2025 },
    composting: { value: 0.00898, unit: 'kg', source: DESNZ + ' – food and drink waste, composting', year: 2025 },
    anaerobic_digestion: { value: 0.00898, unit: 'kg', source: DESNZ + ' – food and drink waste, anaerobic digestion', year: 2025 },
    incineration: { value: 0.00469, unit: 'kg', source: DESNZ + ' – incineration with energy recovery', year: 2025 },
    donation: { value: 0, unit: 'kg', source: ASSUMPTION + ': surplus food donated for eating has no disposal emissions', year: 2025 },
  } as Record<string, Factor>,

  /** Water supply and treatment, kg CO2e per m3. */
  water: { value: 0.36218, unit: 'm3', source: DESNZ + ' – water supply 0.1913 + water treatment 0.17088', year: 2025 } as Factor,

  /** Video streaming, kg CO2e per viewer-hour. */
  streaming: { value: 0.055, unit: 'viewer-hour', source: 'Carbon Trust (2021), Carbon impact of video streaming – Europe average', year: 2021 } as Factor,

  /** Defaults used only when no measured value is entered (always tagged as estimates). */
  assumptions: {
    venueIntensityKwhPerM2Hour: { indoor: 0.08, hybrid: 0.08, outdoor: 0.01, virtual: 0, source: ASSUMPTION },
    defaultHoursPerDay: { value: 10, source: ASSUMPTION },
    carOccupancy: { value: 1.5, source: ASSUMPTION },
  },
} as const;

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
