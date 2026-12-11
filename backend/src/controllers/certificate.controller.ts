import { Request, Response } from 'express';
import { verifyCertificate } from '../services/certificate.service';
import { logger } from '../utils/logger';

/**
 * Public certificate verification.
 * GET /api/certificates/verify/:number
 * Returns only what is printed on the certificate, so it is safe to expose without auth.
 */
export async function verifyCertificateController(req: Request, res: Response): Promise<void> {
  try {
    const certificate = await verifyCertificate(req.params.number);
    if (!certificate) { res.status(404).json({ success: false, error: 'Certificate not found' }); return; }
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json({ success: true, data: { certificate } });
  } catch (error) {
    logger.error('Verify certificate error:', error);
    res.status(500).json({ success: false, error: 'Failed to verify certificate' });
  }
}
