import { query } from '../config/database';
import { logger } from '../utils/logger';
import { getCarbonPrice } from './carbon-price.service';
import { gridFactor } from '../shared/factors';

interface TaxIncentiveInput {
  eventId: string;
  organizationId: string;
  carbonReductionKg: number;
  investmentAmountZar: number;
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
/** South African grid factor from the shared factor library (kg CO2e per kWh, with its source). */
const ZA_GRID = gridFactor('ZA');
const ESKOM_GRID_KG_PER_KWH = ZA_GRID.value;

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
    const carbonReductionKg = Math.max(0, Number(input.carbonReductionKg) || 0);
    const investment = Math.max(0, Number(input.investmentAmountZar) || 0);
    const carbonReductionTons = carbonReductionKg / 1000;

    const kWhSaved = carbonReductionKg / ESKOM_GRID_KG_PER_KWH;
    const section12lDeduction = kWhSaved * SECTION_12L_RAND_PER_KWH;

    const renewableInvestment = investment * 0.3; // assumption: 30% of investment is renewable equipment
    const section12bAllowance = renewableInvestment * 0.5; // first-year 50% (assets over 1 MW: 50/30/20)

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
      `kWh saved estimated from carbon reduction at ${ESKOM_GRID_KG_PER_KWH} kg CO2e/kWh (SA grid: ${ZA_GRID.source}, ${ZA_GRID.year}).`,
      'Section 12L runs to 31 December 2030 (Department of Electricity and Energy, 14 Aug 2025) and needs measurement and verification by a SANEDI-accredited professional. The R0.95/kWh rate is from the 2015 amendment as reported by Cliffe Dekker Hofmeyr; confirm the rate in force with SARS.',
      'EcobServe assumption: 30% of the investment is renewable energy equipment. Section 12B (SARS guide IT39) allows 100% in year one for solar PV up to 1 MW, otherwise 50%/30%/20%; the estimate uses the 50% first-year rate.',
      `Tax saving = deduction x ${CORPORATE_TAX_RATE * 100}% corporate income tax rate.`,
      price
        ? `Avoided carbon cost uses the ${price.year} SA carbon tax rate of R${price.ratePerTonne}/t and is a direct saving only for registered carbon-tax payers.`
        : 'No carbon price on file; avoided carbon cost not calculated.',
    ];

    // Recommendations
    const recommendations = generateRecommendations({ ...input, investmentAmountZar: investment }, carbonReductionTons);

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
function generateRecommendations(input: TaxIncentiveInput, carbonReductionTons: number): string[] {
  const recommendations: string[] = [];

  if (carbonReductionTons >= 1) {
    recommendations.push(
      'You may qualify for the Section 12L energy efficiency allowance: it needs a SANEDI-registered measurement and verification report'
    );
  }

  if (input.investmentAmountZar >= 50000) {
    recommendations.push(
      'Consider investing in renewable energy equipment to maximize Section 12B accelerated depreciation'
    );
  }

  if (carbonReductionTons >= 5) {
    recommendations.push(
      'Significant carbon reduction achieved - consider registering for voluntary carbon credits'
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

