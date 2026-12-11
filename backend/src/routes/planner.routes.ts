import { Router } from 'express';
import { aiBudget } from '../middleware/ai-budget';
import { authenticate } from '../middleware/auth';
import { requireSubscription } from '../middleware/subscription';
import { uuidParams } from '../middleware/params';
import {
  generateAIRecommendationsController,
  generateCertificateController,
  getCertificateController,
  downloadCertificateController,
  calculateTaxIncentivesController,
  getTaxIncentiveController,
  getAvailableOffsetsController,
  purchaseOffsetController,
  getEventOffsetPurchasesController,
  getOrganizationOffsetPurchasesController,
  getSuppliersByCategoryController,
  searchSuppliersController,
  addSupplierToEventController,
  getEventSuppliersController,
  compareWithBenchmarksController
} from '../controllers/planner.controller';

const router = uuidParams(Router());

// All routes require authentication and Planner subscription
router.use(authenticate);
router.use(requireSubscription('planner'));

// AI Recommendations
router.post('/ai-recommendations', aiBudget, generateAIRecommendationsController);

// Green Score Card Certificates
router.post('/certificate', generateCertificateController);
router.get('/certificate/:eventId', getCertificateController);
router.get('/certificate/:eventId/pdf', downloadCertificateController);

// Tax Incentives (South Africa)
router.post('/tax-incentives', calculateTaxIncentivesController);
router.get('/tax-incentives/:eventId', getTaxIncentiveController);

// Carbon Offset Marketplace
router.get('/carbon-offsets', getAvailableOffsetsController);
// Offset purchasing is switched off until payment, atomic stock and registry
// retirement are in place (production/PRODUCTION_GAP_CLOSURE_PLAN.md P0-06/P0-07).
router.post('/carbon-offsets/purchase', (req, res, next) =>
  process.env.OFFSET_PURCHASES_ENABLED === 'true'
    ? purchaseOffsetController(req, res)
    : res.status(503).json({ success: false, error: 'Offset purchasing is not yet available' }));
router.get('/carbon-offsets/event/:eventId', getEventOffsetPurchasesController);
router.get('/carbon-offsets/organization', getOrganizationOffsetPurchasesController);

// Supplier Carbon Tracking
router.get('/suppliers/search', searchSuppliersController);
router.get('/suppliers/:category', getSuppliersByCategoryController);
router.post('/suppliers/event', addSupplierToEventController);
router.get('/suppliers/event/:eventId', getEventSuppliersController);

// Benchmark Comparison
router.post('/benchmarks/compare', compareWithBenchmarksController);

export default router;

