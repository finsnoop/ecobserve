import { Router } from 'express';
import { verifyCertificateController } from '../controllers/certificate.controller';

const router = Router();

// Public: anyone holding a certificate number can check it is genuine.
router.get('/verify/:number', verifyCertificateController);

export default router;
