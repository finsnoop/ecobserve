import { Request, Response, NextFunction } from 'express';
import { query } from '../config/database';

/** EcobServe staff only (role super_admin). Used for registry retirements and verification records. */
export async function requirePlatformAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!req.user) { res.status(401).json({ error: 'Authentication required' }); return; }
  const rows = await query(
    `SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND r.name = 'super_admin' LIMIT 1`,
    [req.user.userId]
  );
  if (!rows.length) { res.status(403).json({ error: 'EcobServe administrators only' }); return; }
  next();
}
