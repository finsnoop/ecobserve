import { Request, Response, NextFunction } from 'express';
import { redis } from '../config/redis';
import { logger } from '../utils/logger';

/**
 * Monthly AI request budget per organisation (production plan P2-11), to cap model costs.
 * AI_MONTHLY_REQUEST_LIMIT (default 500) requests per organisation per calendar month.
 * If Redis is unavailable the request is allowed and the failure logged.
 */
export async function aiBudget(req: Request, res: Response, next: NextFunction): Promise<void> {
  const orgId = req.organizationId;
  if (!orgId) { next(); return; }
  const limit = parseInt(process.env.AI_MONTHLY_REQUEST_LIMIT || '500', 10);
  const month = new Date().toISOString().slice(0, 7);
  const key = `ai:requests:${orgId}:${month}`;
  try {
    const used = await redis.incr(key);
    if (used === 1) await redis.expire(key, 40 * 24 * 60 * 60);
    res.setHeader('X-AI-Requests-Remaining', String(Math.max(0, limit - used)));
    if (used > limit) {
      res.status(429).json({ error: `Your organisation has used its ${limit} AI requests for this month. The allowance resets on the 1st.` });
      return;
    }
  } catch (error) {
    logger.error('AI budget check failed (allowing request)', error);
  }
  next();
}
