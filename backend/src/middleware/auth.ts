import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, TokenPayload } from '../utils/jwt';
import { query } from '../config/database';
import { logger } from '../utils/logger';
import { verifyApiKey, KEY_PREFIX, API_KEY_PATHS } from '../services/api-key.service';

export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'No token provided' });
      return;
    }

    const token = authHeader.split(' ')[1];

    // Organisation API key (Enterprise). Limited to integration endpoints and to its scopes.
    if (token?.startsWith(KEY_PREFIX)) {
      const key = await verifyApiKey(token);
      if (!key) {
        res.status(401).json({ error: 'Invalid or revoked API key' });
        return;
      }
      const path = req.originalUrl.split('?')[0];
      if (!API_KEY_PATHS.some((p) => path === p || path.startsWith(p + '/'))) {
        res.status(403).json({ error: 'API keys can only call the events, measurement and exports endpoints' });
        return;
      }
      const needed = req.method === 'GET' || req.method === 'HEAD' ? 'events:read' : 'events:write';
      if (!key.scopes.includes(needed)) {
        res.status(403).json({ error: `This API key lacks the ${needed} scope` });
        return;
      }
      req.user = { userId: key.userId, email: key.email, organizationId: key.organizationId };
      req.organizationId = key.organizationId;
      (req as any).apiKeyId = key.keyId;
      next();
      return;
    }

    const payload = verifyAccessToken(token);

    if (!payload) {
      res.status(401).json({ error: 'Invalid or expired token' });
      return;
    }

    // Check if user still exists and is active
    const users = await query(
      'SELECT id, email, is_active FROM users WHERE id = $1',
      [payload.userId]
    );

    if (users.length === 0 || !users[0].is_active) {
      res.status(401).json({ error: 'User not found or inactive' });
      return;
    }

    req.user = payload;

    // If organization context is provided, validate membership
    const orgId = req.headers['x-organization-id'] as string || payload.organizationId;
    if (orgId) {
      const membership = await query(
        'SELECT organization_id FROM user_organizations WHERE user_id = $1 AND organization_id = $2',
        [payload.userId, orgId]
      );

      if (membership.length > 0) {
        req.organizationId = orgId;
        req.user.organizationId = orgId;
      } else if (req.headers['x-organization-id']) {
        // An organisation was named explicitly and the user is not a member of it.
        res.status(403).json({ error: 'You are not a member of this organisation' });
        return;
      }
    }

    next();
  } catch (error) {
    logger.error('Authentication error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
}

export function optionalAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }

  const token = authHeader.split(' ')[1];
  const payload = verifyAccessToken(token);

  if (payload) {
    req.user = payload;
  }

  next();
}

// Middleware to require organization context
export function requireOrganization(req: Request, res: Response, next: NextFunction): void {
  if (!req.organizationId) {
    res.status(400).json({ error: 'Organization context required' });
    return;
  }
  next();
}

// Tenant isolation middleware
export function tenantIsolation(req: Request, res: Response, next: NextFunction): void {
  if (!req.organizationId) {
    res.status(400).json({ error: 'Organization context required for this operation' });
    return;
  }

  // Add organization filter to all database queries
  req.query.organizationId = req.organizationId;
  next();
}

