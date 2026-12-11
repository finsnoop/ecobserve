import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import * as settingsController from '../controllers/settings.controller';
import * as privacyController from '../controllers/privacy.controller';
import { requireRole } from '../middleware/rbac';
import { requireSubscription } from '../middleware/subscription';
import { uuidParams } from '../middleware/params';

const router = uuidParams(Router());

// Get all supported currencies (public endpoint)
router.get('/currencies', settingsController.getCurrencies);

// Get exchange rate for a currency (public endpoint)
router.get('/exchange-rate/:currency', settingsController.getExchangeRate);

// Protected routes - require authentication
router.use(authenticate);

// Get current user's settings
router.get('/', settingsController.getSettings);

// Update current user's settings
router.put('/', settingsController.updateSettings);

// Data subject rights (POPIA / GDPR)
router.get('/export', privacyController.exportMyData);
router.delete('/account', privacyController.deleteMyAccount);

// Organisation activity log (Impact Leader and above; owners and admins)
router.get('/audit-log', requireSubscription('impact'), requireRole('org_owner', 'org_admin'), privacyController.getAuditLog);

// Organisation privacy: benchmark contribution (owners and admins)
router.get('/organization-privacy', requireRole('org_owner', 'org_admin'), privacyController.getOrgPrivacy);
router.put('/organization-privacy', requireRole('org_owner', 'org_admin'), privacyController.putOrgPrivacy);

// Organisation API keys (Enterprise; owners and admins)
const keyAdmin = [requireSubscription('enterprise'), requireRole('org_owner', 'org_admin')];
router.get('/api-keys', ...keyAdmin, privacyController.getApiKeys);
router.post('/api-keys', ...keyAdmin, privacyController.postApiKey);
router.delete('/api-keys/:id', ...keyAdmin, privacyController.deleteApiKey);

// Single sign-on (Enterprise; owners and admins)
router.get('/sso', ...keyAdmin, privacyController.getSso);
router.put('/sso', ...keyAdmin, privacyController.putSso);
router.post('/sso/domains', ...keyAdmin, privacyController.addSsoDomain);
router.delete('/sso/domains/:id', ...keyAdmin, privacyController.removeSsoDomain);
router.post('/sso/domains/:id/verify', ...keyAdmin, privacyController.verifySsoDomain);

export default router;

