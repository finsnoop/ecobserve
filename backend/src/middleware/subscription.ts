import { Request, Response, NextFunction } from 'express';
import { query } from '../config/database';
import { getActivePlan } from '../services/plan.service';
import { logger } from '../utils/logger';
import { sendApproachingLimitNotification, sendLimitReachedNotification } from '../services/notification.service';
import { trackLimitReached } from '../services/analytics.service';

/**
 * Middleware to enforce subscription limits (e.g., max events per month for Explorer tier)
 * This creates a "payment wall" that blocks users from exceeding their plan limits
 */
export function enforceSubscriptionLimits(resource: 'event' | 'user') {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.organizationId) {
        res.status(400).json({ error: 'Organization context required' });
        return;
      }

      // The plan whose limits apply (paid subscription, or the organisation's tier).
      const plan = await getActivePlan(req.organizationId);
      const maxEvents = plan.maxEvents;
      const maxUsers = plan.maxUsers;
      const planCode = plan.planCode;

      // Check resource-specific limits
      if (resource === 'event') {
        // -1 means unlimited
        if (maxEvents === -1) {
          next();
          return;
        }

        // Count events created this month (database clock, the same boundary createEvent enforces under a lock)
        const eventCountResult = await query<{ count: string }>(
          `SELECT COUNT(*) as count
           FROM events
           WHERE organization_id = $1
           AND created_at >= date_trunc('month', NOW())`,
          [req.organizationId]
        );

        const eventsThisMonth = parseInt(eventCountResult[0]?.count || '0', 10);
        const usagePercentage = Math.round((eventsThisMonth / maxEvents) * 100);

        // Send notification at 80% usage (approaching limit)
        if (usagePercentage === 80) {
          sendApproachingLimitNotification({
            organizationId: req.organizationId,
            planName: planCode === 'explorer' ? 'Explorer' : 'Unknown',
            currentUsage: eventsThisMonth,
            limit: maxEvents,
            percentage: usagePercentage,
            resourceType: 'events',
          }).catch(err => logger.error('Failed to send approaching limit notification:', err));
        }

        if (eventsThisMonth >= maxEvents) {
          logger.warn(`Subscription limit reached for org ${req.organizationId}: ${eventsThisMonth}/${maxEvents} events this month`);

          // Track analytics event
          if (req.user) {
            trackLimitReached(
              req.organizationId,
              req.user.userId,
              planCode,
              'events',
              maxEvents
            ).catch(err => logger.error('Failed to track limit reached event:', err));
          }

          // Send notification at 100% usage (limit reached)
          sendLimitReachedNotification({
            organizationId: req.organizationId,
            planName: planCode === 'explorer' ? 'Explorer' : 'Unknown',
            currentUsage: eventsThisMonth,
            limit: maxEvents,
            percentage: 100,
            resourceType: 'events',
          }).catch(err => logger.error('Failed to send limit reached notification:', err));

          res.status(403).json({
            error: 'Subscription limit reached',
            message: `You've reached your plan limit of ${maxEvents} events per month. Upgrade to create more events.`,
            limit: maxEvents,
            current: eventsThisMonth,
            planCode,
            upgradeUrl: '/pricing',
          });
          return;
        }

        // Add usage info to request for logging/analytics
        req.subscriptionUsage = {
          eventsThisMonth,
          maxEvents,
          planCode,
        };
      }

      if (resource === 'user') {
        // -1 means unlimited
        if (maxUsers === -1) {
          next();
          return;
        }

        // Count current users in organization
        const userCountResult = await query<{ count: string }>(
          `SELECT COUNT(*) as count
           FROM user_organizations
           WHERE organization_id = $1`,
          [req.organizationId]
        );

        const currentUsers = parseInt(userCountResult[0]?.count || '0', 10);

        if (currentUsers >= maxUsers) {
          logger.warn(`User limit reached for org ${req.organizationId}: ${currentUsers}/${maxUsers} users`);
          res.status(403).json({
            error: 'User limit reached',
            message: `You've reached your plan limit of ${maxUsers} user(s). Upgrade to add more team members.`,
            limit: maxUsers,
            current: currentUsers,
            planCode,
            upgradeUrl: '/pricing',
          });
          return;
        }
      }

      next();
    } catch (error) {
      logger.error('Subscription limit check error:', error);
      // Fail open - don't block on errors, but log them
      next();
    }
  };
}

const TIER_LEVEL: Record<string, number> = { explorer: 1, free: 1, planner: 2, impact: 3, impact_leader: 3, enterprise: 4 };
const TIER_NAME: Record<string, string> = { explorer: 'Explorer', free: 'Explorer', planner: 'Planner', impact: 'Impact Leader', impact_leader: 'Impact Leader', enterprise: 'Enterprise' };

/**
 * The plan an organisation is on right now. A paid plan whose period has ended counts as
 * Explorer (same rule as plan.service getActivePlan), so lapsed organisations keep Explorer access.
 */
export function effectiveTier(tier: string | null | undefined, expiresAt: string | Date | null | undefined): { tier: string; endedTier?: string; endedAt?: string } {
  const t = tier || 'explorer';
  if ((TIER_LEVEL[t] || 1) > 1 && expiresAt && new Date(expiresAt) < new Date()) {
    return { tier: 'explorer', endedTier: t, endedAt: new Date(expiresAt).toISOString() };
  }
  return { tier: t };
}

/** The 403 body sent when a feature needs a higher plan. */
export function upgradeRequired(requiredTier: string, current: { tier: string; endedTier?: string; endedAt?: string }) {
  const needed = TIER_NAME[requiredTier] || requiredTier;
  const ended = current.endedTier && current.endedAt
    ? ` Your ${TIER_NAME[current.endedTier] || current.endedTier} plan ended on ${new Date(current.endedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}, so your organisation is on Explorer.`
    : '';
  return {
    error: 'Upgrade required',
    code: 'upgrade_required',
    message: `This feature is included in the ${needed} plan and above. Upgrade your plan to use it.${ended}`,
    currentTier: current.tier,
    requiredTier,
    planEndedAt: current.endedAt ?? null,
    upgradeUrl: '/pricing',
  };
}

/**
 * Middleware to require a specific subscription tier or higher
 * Tier hierarchy: explorer < planner < impact < enterprise
 */
export function requireSubscription(requiredTier: 'explorer' | 'planner' | 'impact' | 'enterprise') {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.organizationId) {
        res.status(400).json({ error: 'Organization context required' });
        return;
      }

      const orgResult = await query<{ subscription_tier: string; subscription_expires_at: string | null }>(
        'SELECT subscription_tier, subscription_expires_at FROM organizations WHERE id = $1',
        [req.organizationId]
      );
      if (orgResult.length === 0) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }

      const current = effectiveTier(orgResult[0].subscription_tier, orgResult[0].subscription_expires_at);
      if ((TIER_LEVEL[current.tier] || 1) < (TIER_LEVEL[requiredTier] || 1)) {
        res.status(403).json(upgradeRequired(requiredTier, current));
        return;
      }
      next();
    } catch (error) {
      logger.error('Subscription tier check error:', error);
      // Fail open
      next();
    }
  };
}

/**
 * Alias for requireSubscription for cleaner route definitions
 */
export const requireTier = requireSubscription;
