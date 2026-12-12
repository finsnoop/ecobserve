import { Router } from 'express';
import { aiBudget } from '../middleware/ai-budget';
import { authenticate, requireOrganization } from '../middleware/auth';
import { loadUserPermissions, requirePermission } from '../middleware/rbac';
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
router.use(authenticate, loadUserPermissions, requireOrganization);
router.use(requireSubscription('planner'));

// AI Recommendations
router.post('/ai-recommendations', requirePermission('event:update'), aiBudget, generateAIRecommendationsController);

// Green Score Card Certificates
router.post('/certificate', requirePermission('event:update'), generateCertificateController);
router.get('/certificate/:eventId', requirePermission('event:read'), getCertificateController);
router.get('/certificate/:eventId/pdf', requirePermission('event:read'), downloadCertificateController);

// Tax Incentives (South Africa)
router.post('/tax-incentives', requirePermission('incentive:read'), calculateTaxIncentivesController);
router.get('/tax-incentives/:eventId', requirePermission('incentive:read'), getTaxIncentiveController);

// Carbon Offset Marketplace
router.get('/carbon-offsets', requirePermission('event:read'), getAvailableOffsetsController);
// Offset purchasing is switched off until payment, atomic stock and registry
// retirement are in place (production/PRODUCTION_GAP_CLOSURE_PLAN.md P0-06/P0-07).
router.post('/carbon-offsets/purchase', requirePermission('payment:create'), (req, res, next) =>
  process.env.OFFSET_PURCHASES_ENABLED === 'true'
    ? purchaseOffsetController(req, res)
    : res.status(503).json({ success: false, error: 'Offset purchasing is not yet available' }));
router.get('/carbon-offsets/event/:eventId', requirePermission('payment:read'), getEventOffsetPurchasesController);
router.get('/carbon-offsets/organization', requirePermission('payment:read'), getOrganizationOffsetPurchasesController);

// Supplier Carbon Tracking
router.get('/suppliers/search', requirePermission('event:read'), searchSuppliersController);
router.get('/suppliers/:category', requirePermission('event:read'), getSuppliersByCategoryController);
router.post('/suppliers/event', requirePermission('event:update'), addSupplierToEventController);
router.get('/suppliers/event/:eventId', requirePermission('event:read'), getEventSuppliersController);

// Benchmark Comparison
router.post('/benchmarks/compare', requirePermission('event:read'), compareWithBenchmarksController);

export default router;

