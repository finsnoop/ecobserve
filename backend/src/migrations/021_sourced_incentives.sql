-- Migration 021: South African incentives with sources (production plan P2-10).
-- Every active incentive must cite a source_url and a last_checked_at date.

INSERT INTO tax_incentives (name, description, region, category, percentage_credit, max_credit, eligibility_criteria, valid_until, is_active, source_url, last_checked_at)
SELECT 'Section 12L energy-efficiency savings allowance',
       'A deduction per kWh of energy saved, measured and verified by a SANEDI-accredited professional and registered with SANEDI. Extended to 31 December 2030 (Department of Electricity and Energy, 14 Aug 2025). Rate used by EcobServe: R0.95 per kWh (2015 amendment, as reported by Cliffe Dekker Hofmeyr); confirm the rate in force with SARS.',
       'za', 'energy', NULL, NULL,
       '["Energy savings measured and verified against a baseline by a SANEDI-accredited M&V professional", "Project registered on the SANEDI 12L portal (sanedi12ltax.org.za)", "Savings claimed in the year of assessment they occur, before 31 December 2030"]'::jsonb,
       DATE '2030-12-31', true,
       'https://www.gov.za/news/media-statements/deputy-minister-samantha-graham-mar%C3%A9-extension-deadline-section-12l-tax',
       DATE '2026-11-23'
WHERE NOT EXISTS (SELECT 1 FROM tax_incentives WHERE name = 'Section 12L energy-efficiency savings allowance');

INSERT INTO tax_incentives (name, description, region, category, percentage_credit, max_credit, eligibility_criteria, valid_until, is_active, source_url, last_checked_at)
SELECT 'Section 12B renewable energy allowance',
       'Accelerated capital allowance for assets used to generate electricity from renewable sources: 100% in the first year for photovoltaic solar not exceeding one megawatt; otherwise 50% / 30% / 20% over three years (SARS guide IT39).',
       'za', 'energy', 50.00, NULL,
       '["New or used asset brought into use by the taxpayer for the first time in a trade", "Generates electricity from wind, solar (PV or concentrated), hydro (up to 30 MW) or biomass", "Claimed from the year the asset is brought into use"]'::jsonb,
       NULL, true,
       'https://www.sars.gov.za/legal-pub-guide-it39-guide-on-the-allowances-and-deductions-relating-to-assets-used-in-the-generation-of-electricity',
       DATE '2026-11-23'
WHERE NOT EXISTS (SELECT 1 FROM tax_incentives WHERE name = 'Section 12B renewable energy allowance');
