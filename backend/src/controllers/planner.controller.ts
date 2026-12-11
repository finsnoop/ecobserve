import { Request, Response } from 'express';
import { generateAIRecommendations } from '../services/ai-recommendations.service';
import { generateCertificate, getCertificateByEventId, renderCertificatePdf, verifyUrlFor, CertificateError } from '../services/certificate.service';
import { calculateTaxIncentives, getTaxIncentiveByEventId } from '../services/tax-incentive.service';
import {
  getAvailableOffsets,
  startOffsetPurchase,
  OffsetError,
  getEventOffsetPurchases,
  getOrganizationOffsetPurchases
} from '../services/carbon-offset.service';
import {
  getSuppliersByCategory,
  searchSuppliers,
  addSupplierToEvent,
  getEventSuppliers
} from '../services/supplier.service';
import { compareWithBenchmarks } from '../services/benchmark.service';
import { logger } from '../utils/logger';
import { paystack } from '../utils/paystack';
import { config } from '../config';
import { audit } from '../utils/audit';
import { eventBelongsToOrg } from '../utils/ownership';

const notFound = (res: Response) => res.status(404).json({ success: false, error: 'Event not found' });

/**
 * Generate AI-powered recommendations
 * POST /api/planner/ai-recommendations
 */
export async function generateAIRecommendationsController(req: Request, res: Response): Promise<void> {
  try {
    const { eventId, inputs, carbonFootprint } = req.body;
    const organizationId = req.organizationId;

    if (!organizationId) {
      res.status(401).json({ success: false, error: 'Organization ID required' });
      return;
    }

    if (eventId && !(await eventBelongsToOrg(eventId, organizationId))) { notFound(res); return; }

    const recommendations = await generateAIRecommendations(
      eventId || null,
      organizationId,
      inputs,
      carbonFootprint
    );

    res.json({
      success: true,
      data: { recommendations }
    });

  } catch (error) {
    logger.error('AI recommendations error:', error);
    res.status(500).json({ success: false, error: 'Failed to generate AI recommendations' });
  }
}

/**
 * Issue a Green Score Certificate for a saved event
 * POST /api/planner/certificate   body: { eventId }
 */
export async function generateCertificateController(req: Request, res: Response): Promise<void> {
  try {
    const organizationId = req.organizationId;
    if (!organizationId) { res.status(400).json({ success: false, error: 'Organization context required' }); return; }

    const certificate = await generateCertificate(req.body?.eventId, organizationId);
    await audit(req, 'certificate.issued', 'event', req.body?.eventId, { after: { certificateNumber: (certificate as any)?.certificateNumber ?? (certificate as any)?.certificate_number } });
    res.status(201).json({ success: true, data: { certificate } });
  } catch (error: any) {
    if (error instanceof CertificateError) { res.status(error.status).json({ success: false, error: error.message }); return; }
    logger.error('Certificate generation error:', error);
    res.status(500).json({ success: false, error: 'Failed to generate certificate' });
  }
}

/**
 * Latest certificate for an event
 * GET /api/planner/certificate/:eventId
 */
export async function getCertificateController(req: Request, res: Response): Promise<void> {
  try {
    const organizationId = req.organizationId;
    if (!organizationId) { res.status(400).json({ success: false, error: 'Organization context required' }); return; }
    const certificate = await getCertificateByEventId(req.params.eventId, organizationId);
    res.json({ success: true, data: { certificate: certificate ? { ...certificate, verifyUrl: verifyUrlFor(certificate.certificateNumber) } : null } });
  } catch (error) {
    logger.error('Get certificate error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch certificate' });
  }
}

/**
 * Download the latest certificate for an event as PDF
 * GET /api/planner/certificate/:eventId/pdf
 */
export async function downloadCertificateController(req: Request, res: Response): Promise<void> {
  try {
    const organizationId = req.organizationId;
    if (!organizationId) { res.status(400).json({ success: false, error: 'Organization context required' }); return; }
    const certificate = await getCertificateByEventId(req.params.eventId, organizationId);
    if (!certificate) { res.status(404).json({ success: false, error: 'Certificate not found' }); return; }
    const pdf = renderCertificatePdf(certificate);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="ecobserve-certificate-${certificate.certificateNumber}.pdf"`);
    res.send(pdf);
  } catch (error) {
    logger.error('Download certificate error:', error);
    res.status(500).json({ success: false, error: 'Failed to download certificate' });
  }
}

/**
 * Calculate tax incentives
 * POST /api/planner/tax-incentives
 */
export async function calculateTaxIncentivesController(req: Request, res: Response): Promise<void> {
  try {
    const input = req.body;
    const organizationId = req.organizationId;

    if (!organizationId) {
      res.status(401).json({ success: false, error: 'Organization ID required' });
      return;
    }

    if (!(await eventBelongsToOrg(input.eventId, organizationId))) { notFound(res); return; }
    input.organizationId = organizationId;
    const result = await calculateTaxIncentives(input);

    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    logger.error('Tax incentive calculation error:', error);
    res.status(500).json({ success: false, error: 'Failed to calculate tax incentives' });
  }
}

/**
 * Get tax incentive by event ID
 * GET /api/planner/tax-incentives/:eventId
 */
export async function getTaxIncentiveController(req: Request, res: Response): Promise<void> {
  try {
    const { eventId } = req.params;
    const organizationId = req.organizationId;
    if (!organizationId || !(await eventBelongsToOrg(eventId, organizationId))) { notFound(res); return; }
    const taxIncentive = await getTaxIncentiveByEventId(eventId, organizationId);

    res.json({
      success: true,
      data: { taxIncentive }
    });

  } catch (error) {
    logger.error('Get tax incentive error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch tax incentive' });
  }
}

/**
 * Get available carbon offsets
 * GET /api/planner/carbon-offsets
 */
export async function getAvailableOffsetsController(req: Request, res: Response): Promise<void> {
  try {
    const { projectType, maxPrice, certification } = req.query;
    
    const filters = {
      projectType: projectType as string,
      maxPrice: maxPrice ? parseFloat(maxPrice as string) : undefined,
      certification: certification as string
    };

    const offsets = await getAvailableOffsets(filters);

    res.json({
      success: true,
      data: { offsets }
    });

  } catch (error) {
    logger.error('Get carbon offsets error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch carbon offsets' });
  }
}

/**
 * Purchase carbon offset
 * POST /api/planner/carbon-offsets/purchase
 */
export async function purchaseOffsetController(req: Request, res: Response): Promise<void> {
  try {
    const organizationId = req.organizationId;
    if (!organizationId || !req.user) { res.status(401).json({ success: false, error: 'Organization ID required' }); return; }
    const { eventId, offsetId, tonsPurchased } = req.body || {};
    if (!(await eventBelongsToOrg(eventId, organizationId))) { notFound(res); return; }
    const result = await startOffsetPurchase(
      { eventId, organizationId, userId: req.user.userId, email: req.user.email, offsetId: Number(offsetId), tonsPurchased: Number(tonsPurchased) },
      { initialize: paystack.transaction.initialize, callbackUrl: `${config.frontendUrl}/events/${eventId}/measure?offset=pending` }
    );
    await audit(req, 'offset.purchase_started', 'event', eventId, { after: { purchaseId: result.purchaseId, tons: Number(tonsPurchased), totalZar: result.totalZar } });
    res.status(201).json({ success: true, data: result });
  } catch (error: any) {
    if (error instanceof OffsetError) { res.status(error.status).json({ success: false, error: error.message }); return; }
    logger.error('Purchase offset error:', error);
    res.status(500).json({ success: false, error: 'Failed to start the purchase' });
  }
}

/**
 * Get offset purchases for event
 * GET /api/planner/carbon-offsets/event/:eventId
 */
export async function getEventOffsetPurchasesController(req: Request, res: Response): Promise<void> {
  try {
    const { eventId } = req.params;
    const organizationId = req.organizationId;
    if (!organizationId || !(await eventBelongsToOrg(eventId, organizationId))) { notFound(res); return; }
    const purchases = await getEventOffsetPurchases(eventId, organizationId);

    res.json({
      success: true,
      data: { purchases }
    });

  } catch (error) {
    logger.error('Get event offset purchases error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch offset purchases' });
  }
}

/**
 * Get offset purchases for organization
 * GET /api/planner/carbon-offsets/organization
 */
export async function getOrganizationOffsetPurchasesController(req: Request, res: Response): Promise<void> {
  try {
    const organizationId = req.organizationId;

    if (!organizationId) {
      res.status(401).json({ success: false, error: 'Organization ID required' });
      return;
    }

    const purchases = await getOrganizationOffsetPurchases(organizationId);

    res.json({
      success: true,
      data: { purchases }
    });

  } catch (error) {
    logger.error('Get organization offset purchases error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch offset purchases' });
  }
}

/**
 * Get suppliers by category
 * GET /api/planner/suppliers/:category
 */
export async function getSuppliersByCategoryController(req: Request, res: Response): Promise<void> {
  try {
    const { category } = req.params;
    const { minCarbonScore } = req.query;

    const suppliers = await getSuppliersByCategory(
      category,
      minCarbonScore ? parseInt(minCarbonScore as string) : undefined
    );

    res.json({
      success: true,
      data: { suppliers }
    });

  } catch (error) {
    logger.error('Get suppliers error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch suppliers' });
  }
}

/**
 * Search suppliers
 * GET /api/planner/suppliers/search
 */
export async function searchSuppliersController(req: Request, res: Response): Promise<void> {
  try {
    const { q, category } = req.query;

    if (!q) {
      res.status(400).json({ success: false, error: 'Search query required' });
      return;
    }

    const suppliers = await searchSuppliers(q as string, category as string);

    res.json({
      success: true,
      data: { suppliers }
    });

  } catch (error) {
    logger.error('Search suppliers error:', error);
    res.status(500).json({ success: false, error: 'Failed to search suppliers' });
  }
}

/**
 * Add supplier to event
 * POST /api/planner/suppliers/event
 */
export async function addSupplierToEventController(req: Request, res: Response): Promise<void> {
  try {
    const { eventId, supplierId, category, costZar, carbonImpactKg } = req.body;
    const organizationId = req.organizationId;
    if (!organizationId || !(await eventBelongsToOrg(eventId, organizationId))) { notFound(res); return; }

    await addSupplierToEvent(eventId, supplierId, category, costZar, carbonImpactKg);

    res.json({
      success: true,
      message: 'Supplier added to event'
    });

  } catch (error) {
    logger.error('Add supplier to event error:', error);
    res.status(500).json({ success: false, error: 'Failed to add supplier to event' });
  }
}

/**
 * Get suppliers for event
 * GET /api/planner/suppliers/event/:eventId
 */
export async function getEventSuppliersController(req: Request, res: Response): Promise<void> {
  try {
    const { eventId } = req.params;
    const organizationId = req.organizationId;
    if (!organizationId || !(await eventBelongsToOrg(eventId, organizationId))) { notFound(res); return; }
    const suppliers = await getEventSuppliers(eventId, organizationId);

    res.json({
      success: true,
      data: { suppliers }
    });

  } catch (error) {
    logger.error('Get event suppliers error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch event suppliers' });
  }
}

/**
 * Compare with industry benchmarks
 * POST /api/planner/benchmarks/compare
 */
export async function compareWithBenchmarksController(req: Request, res: Response): Promise<void> {
  try {
    const data = req.body;
    const comparison = await compareWithBenchmarks(data);

    res.json({
      success: true,
      data: comparison
    });

  } catch (error: any) {
    if (/must be a non-negative number/.test(error?.message || '')) {
      res.status(400).json({ success: false, error: error.message });
      return;
    }
    logger.error('Benchmark comparison error:', error);
    res.status(500).json({ success: false, error: 'Failed to compare with benchmarks' });
  }
}

