import { query } from '../config/database';
import { logger } from '../utils/logger';

interface Supplier {
  id?: number;
  name: string;
  category: string;
  location: string;
  carbonScore: number;
  sustainabilityRating: string;
  certifications: string[];
  contactEmail?: string;
  contactPhone?: string;
  websiteUrl?: string;
  description?: string;
  isVerified: boolean;
}

/**
 * Get suppliers by category with carbon scores
 */
export async function getSuppliersByCategory(category: string, minCarbonScore?: number): Promise<Supplier[]> {
  try {
    let sql = 'SELECT * FROM suppliers WHERE category = $1 AND is_listed IS NOT FALSE';
    const params: any[] = [category];

    if (minCarbonScore) {
      sql += ' AND carbon_score >= $2';
      params.push(minCarbonScore);
    }

    sql += ' ORDER BY carbon_score DESC, sustainability_rating ASC';

    const suppliers = await query<Supplier>(sql, params);
    return suppliers;

  } catch (error) {
    logger.error('Failed to fetch suppliers:', error);
    throw new Error('Failed to fetch suppliers');
  }
}

/**
 * Search suppliers
 */
export async function searchSuppliers(searchTerm: string, category?: string): Promise<Supplier[]> {
  try {
    let sql = `SELECT * FROM suppliers 
               WHERE (name ILIKE $1 OR description ILIKE $1) AND is_listed IS NOT FALSE`;
    const params: any[] = [`%${searchTerm}%`];

    if (category) {
      sql += ' AND category = $2';
      params.push(category);
    }

    sql += ' ORDER BY carbon_score DESC LIMIT 50';

    const suppliers = await query<Supplier>(sql, params);
    return suppliers;

  } catch (error) {
    logger.error('Failed to search suppliers:', error);
    throw new Error('Failed to search suppliers');
  }
}

/**
 * Add supplier to event
 */
export async function addSupplierToEvent(
  eventId: string,
  supplierId: number,
  category: string,
  costZar?: number,
  carbonImpactKg?: number
): Promise<void> {
  try {
    await query(
      `INSERT INTO event_suppliers (event_id, supplier_id, category, cost_zar, carbon_impact_kg)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (event_id, supplier_id, category) DO UPDATE
       SET cost_zar = $4, carbon_impact_kg = $5`,
      [eventId, supplierId, category, costZar, carbonImpactKg]
    );

    logger.info(`Supplier ${supplierId} added to event ${eventId}`);

  } catch (error) {
    logger.error('Failed to add supplier to event:', error);
    throw new Error('Failed to add supplier to event');
  }
}

/**
 * Get suppliers for an event
 */
export async function getEventSuppliers(eventId: string, organizationId: string): Promise<any[]> {
  try {
    const suppliers = await query(
      `SELECT 
        es.*,
        s.name,
        s.carbon_score,
        s.sustainability_rating,
        s.certifications,
        s.location
      FROM event_suppliers es
      JOIN suppliers s ON es.supplier_id = s.id
      JOIN events e ON e.id = es.event_id
      WHERE es.event_id = $1 AND e.organization_id = $2
      ORDER BY s.carbon_score DESC`,
      [eventId, organizationId]
    );

    return suppliers;

  } catch (error) {
    logger.error('Failed to fetch event suppliers:', error);
    throw new Error('Failed to fetch event suppliers');
  }
}

/**
 * Seed initial suppliers
 */
export async function seedSuppliers(): Promise<void> {
  // The directory only lists real suppliers whose certifications have evidence on file
  // (certification_evidence_url). Add them through an admin script, not a seed of examples.
  logger.info('Supplier seed skipped: suppliers are added individually with certification evidence.');
}

