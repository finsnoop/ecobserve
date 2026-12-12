import { query } from '../config/database';
import { logger } from '../utils/logger';
import { getCarbonPrice } from './carbon-price.service';

export interface TaxIncentiveInput {
  eventId: string;
  organizationId: string;
  /** Energy saved in kWh, from a SANEDI-registered measurement and verification report (Section 12L). */
  kWhSaved?: number;
  /** Cost of renewable energy equipment brought into use (Section 12B). */
  renewableInvestmentZar?: number;
  /** True when the equipment is solar PV of 1 MW or less (100% first-year allowance). */
  solarPvUpTo1MW?: boolean;
  /** Carbon reduction in kg CO2e, for the avoided carbon tax indicator. */
  carbonReductionKg?: number;
  taxYear?: string;
}

interface TaxIncentiveResult {
  /** Section 12L deduction from taxable income (not cash). */
  section12lDeduction: number;
  /** Section 12B first-year allowance, deducted from taxable income (not cash). */
  section12bAllowance: number;
  /** Estimated tax saved: deductions x corporate income tax rate. */
  totalTaxBenefit: number;
  breakdown: {
    energyEfficiencyAllowance: number;
    renewableEnergyDeduction: number;
    section12lTaxSaving: number;
    section12bTaxSaving: number;
    /**
     * Avoided carbon cost at the SA carbon tax rate. A real tax saving only for registered
     * carbon-tax payers; otherwise an indicator of cost passed through in energy prices.
     * Not included in totalTaxBenefit.
     */
    carbonTaxSavings: number;
    carbonPricePerTonne: number | null;
    carbonPriceYear: number | null;
    carbonPriceSource: string | null;
    corporateTaxRate: number;
  };
  assumptions: string[];
  recommendations: string[];
}

/** SA corporate income tax rate (27% for years of assessment ending on or after 31 March 2023). */
const CORPORATE_TAX_RATE = 0.27;
/** Section 12L allowance per kWh saved (2015 amendment, reported by Cliffe Dekker Hofmeyr; confirm with SARS). */
const SECTION_12L_RAND_PER_KWH = 0.95;
/** Section 12B first-year allowance (SARS guide IT39): 100% for solar PV up to 1 MW, otherwise 50% (then 30%, 20%). */
const SECTION_12B_FIRST_YEAR = { solarPvUpTo1MW: 1, other: 0.5 };

/**
 * Estimate South African tax incentives for carbon reduction.
 * - Section 12L: energy efficiency allowance per kWh saved (needs SANEDI-registered M&V).
 * - Section 12B: accelerated capital allowance for renewable energy assets.
 * - Carbon tax: avoided carbon cost at the scheduled rate (reported separately).
 * These are planning estimates; eligibility and current validity must be confirmed with SARS
 * or a tax practitioner.
 */
export async function calculateTaxIncentives(input: TaxIncentiveInput): Promise<TaxIncentiveResult> {
  try {
    const num = (v: unknown) => Math.max(0, Number(v) || 0);
    const kWhSaved = num(input.kWhSaved);
    const investment = num(input.renewableInvestmentZar);
    const carbonReductionKg = num(input.carbonReductionKg);
    const carbonReductionTons = carbonReductionKg / 1000;

    // Only the figures the organiser entered: nothing is inferred or assumed.
    const section12lDeduction = kWhSaved * SECTION_12L_RAND_PER_KWH;
    const rate12b = input.solarPvUpTo1MW ? SECTION_12B_FIRST_YEAR.solarPvUpTo1MW : SECTION_12B_FIRST_YEAR.other;
    const section12bAllowance = investment * rate12b;

    const section12lTaxSaving = section12lDeduction * CORPORATE_TAX_RATE;
    const section12bTaxSaving = section12bAllowance * CORPORATE_TAX_RATE;

    const price = await getCarbonPrice('za');
    const carbonTaxSavings = price ? carbonReductionTons * price.ratePerTonne : 0;

    const totalTaxBenefit = section12lTaxSaving + section12bTaxSaving;

    const breakdown = {
      energyEfficiencyAllowance: section12lDeduction,
      renewableEnergyDeduction: section12bAllowance,
      section12lTaxSaving,
      section12bTaxSaving,
      carbonTaxSavings,
      carbonPricePerTonne: price?.ratePerTonne ?? null,
      carbonPriceYear: price?.year ?? null,
      carbonPriceSource: price?.sourceUrl ?? null,
      corporateTaxRate: CORPORATE_TAX_RATE,
    };

    const assumptions = [
      `Section 12L uses the ${kWhSaved.toLocaleString('en-ZA')} kWh saved that you entered, which must come from a measurement and verification report.`,
      'Section 12L runs to 31 December 2030 (Department of Electricity and Energy, 14 Aug 2025) and needs measurement and verification by a SANEDI-accredited professional. The R0.95/kWh rate is from the 2015 amendment as reported by Cliffe Dekker Hofmeyr; confirm the rate in force with SARS.',
      `Section 12B (SARS guide IT39): ${rate12b * 100}% first-year allowance on the R${investment.toLocaleString('en-ZA')} renewable equipment cost you entered (${input.solarPvUpTo1MW ? 'solar PV up to 1 MW' : 'other renewable assets: 50% / 30% / 20% over three years'}).`,
      `Tax saving = deduction x ${CORPORATE_TAX_RATE * 100}% corporate income tax rate.`,
      price
        ? `Avoided carbon cost uses the ${price.year} SA carbon tax rate of R${price.ratePerTonne}/t and is a direct saving only for registered carbon-tax payers.`
        : 'No carbon price on file; avoided carbon cost not calculated.',
    ];

    // Recommendations
    const recommendations = generateRecommendations(kWhSaved, investment, carbonReductionTons);

    // Save to database
    await query(
      `INSERT INTO event_tax_calculations (
        event_id, organization_id, carbon_reduction_kg, investment_amount_zar,
        section_12l_deduction, section_12b_allowance, total_tax_benefit, tax_year, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        input.eventId,
        input.organizationId,
        carbonReductionKg,
        investment,
        section12lDeduction,
        section12bAllowance,
        totalTaxBenefit,
        input.taxYear || getCurrentTaxYear(),
        JSON.stringify({ breakdown, assumptions, recommendations })
      ]
    );

    logger.info(`Tax incentive calculated for event ${input.eventId}: R${totalTaxBenefit.toFixed(2)}`);

    return {
      section12lDeduction,
      section12bAllowance,
      totalTaxBenefit,
      breakdown,
      assumptions,
      recommendations
    };

  } catch (error) {
    logger.error('Failed to calculate tax incentives:', error);
    throw new Error('Tax incentive calculation failed');
  }
}

/**
 * Generate tax optimization recommendations
 */
function generateRecommendations(kWhSaved: number, investment: number, carbonReductionTons: number): string[] {
  const recommendations: string[] = [];

  if (kWhSaved > 0) {
    recommendations.push(
      'You may qualify for the Section 12L energy efficiency allowance: it needs a SANEDI-registered measurement and verification report'
    );
  }

  if (investment > 0) {
    recommendations.push(
      'Section 12B applies to equipment owned by the taxpayer and brought into use for trade; keep the invoices and commissioning date'
    );
  }

  if (carbonReductionTons > 0) {
    recommendations.push(
      'The avoided carbon tax is a direct saving only for registered carbon-tax payers'
    );
  }

  recommendations.push(
    'Maintain detailed records of energy consumption and carbon reduction for SARS audit purposes'
  );

  recommendations.push(
    'Confirm eligibility with a registered tax practitioner before claiming; these figures are estimates'
  );

  return recommendations;
}

/**
 * Get current South African tax year (March to February)
 */
function getCurrentTaxYear(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 1-12
  
  if (month >= 3) {
    return `${year}/${year + 1}`;
  } else {
    return `${year - 1}/${year}`;
  }
}

/**
 * Get tax incentive calculation by event ID
 */
export async function getTaxIncentiveByEventId(eventId: string, organizationId: string): Promise<any> {
  const result = await query(
    'SELECT * FROM event_tax_calculations WHERE event_id = $1 AND organization_id = $2 ORDER BY created_at DESC LIMIT 1',
    [eventId, organizationId]
  );
  return result[0] || null;
}

/**
 * Get all tax incentives for an organization
 */
export async function getTaxIncentivesByOrganization(organizationId: string, taxYear?: string): Promise<any[]> {
  let sql = 'SELECT * FROM event_tax_calculations WHERE organization_id = $1';
  const params: any[] = [organizationId];

  if (taxYear) {
    sql += ' AND tax_year = $2';
    params.push(taxYear);
  }

  sql += ' ORDER BY created_at DESC';

  return await query(sql, params);
}

