import { Router } from 'express';
import * as sso from '../services/sso.service';
import { config } from '../config';
import { audit } from '../utils/audit';
import { logger } from '../utils/logger';
import * as authController from '../controllers/auth.controller';
import { authenticate, optionalAuth } from '../middleware/auth';
import { loadUserPermissions } from '../middleware/rbac';
import { authRateLimiter, passwordResetRateLimiter } from '../middleware/rate-limiter';

const router = Router();

// Public routes with enhanced rate limiting
router.post('/register', authRateLimiter, authController.registerValidation, authController.register);
router.post('/login', authRateLimiter, authController.loginValidation, authController.login);
router.post('/refresh', authController.refresh);

// Email verification
router.post('/verify-email', authController.verifyEmailValidation, authController.verifyEmail);
router.post('/resend-verification', authRateLimiter, authController.resendVerificationValidation, authController.resendVerification);

// Password reset with strict rate limiting
router.post('/forgot-password', passwordResetRateLimiter, authController.forgotPasswordValidation, authController.forgotPassword);
router.post('/reset-password', passwordResetRateLimiter, authController.resetPasswordValidation, authController.resetPassword);

// Protected routes
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, loadUserPermissions, authController.me);

// Two-Factor Authentication (protected)
router.post('/2fa/setup', authenticate, authController.setup2FA);
router.post('/2fa/enable', authenticate, authController.enable2FAValidation, authController.enable2FA);
router.post('/2fa/disable', authenticate, authController.disable2FAValidation, authController.disable2FA);
router.get('/2fa/status', authenticate, authController.get2FAStatus);
router.post('/2fa/verify', authenticate, authController.verify2FAValidation, authController.verify2FA);

// Single sign-on (OpenID Connect)
router.post('/sso/start', authRateLimiter, async (req, res) => {
  try {
    res.json({ url: await sso.startSso(String(req.body?.email || '')) });
  } catch (error) {
    if (error instanceof sso.SsoError) { res.status(error.status).json({ error: error.message }); return; }
    logger.error('SSO start failed', error);
    res.status(502).json({ error: 'Could not contact your identity provider' });
  }
});
router.get('/sso/callback', async (req, res) => {
  try {
    const result = await sso.finishSso(req.query as Record<string, string>);
    res.cookie('refreshToken', result.tokens.refreshToken, {
      httpOnly: true, secure: config.env === 'production', sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    await audit(req, 'auth.login_sso', 'user', result.user.id, { userId: result.user.id, organizationId: result.organizationId });
    res.redirect(`${config.frontendUrl}/auth/callback`);
  } catch (error) {
    logger.warn('SSO callback failed', { error: (error as Error).message });
    const msg = error instanceof sso.SsoError ? error.message : 'Single sign-on failed';
    res.redirect(`${config.frontendUrl}/login?error=${encodeURIComponent(msg)}`);
  }
});

export default router;

