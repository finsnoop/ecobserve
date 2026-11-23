import { Request, Response } from 'express';
import { getActivePlan } from '../services/plan.service';
import { query } from '../config/database';
import { logger } from '../utils/logger';

/**
 * Get organization's subscription usage statistics
 * Returns current usage vs. limits for events, users, etc.
 */
export async function getSubscriptionUsage(req: Request, res: Response) {
  try {
    if (!req.organizationId) {
      return res.status(400).json({ error: 'Organization context required' });
    }

    // The plan whose limits apply (paid subscription, or the organisation's tier).
    const { source: _source, ...subscription } = await getActivePlan(req.organizationId);

    // Count events created this month
    const now = new Date();
    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    
    const eventCountResult = await query<{ count: string }>(
      `SELECT COUNT(*) as count
       FROM events
       WHERE organization_id = $1
       AND created_at >= $2`,
      [req.organizationId, firstDayOfMonth.toISOString()]
    );

    const eventsThisMonth = parseInt(eventCountResult[0]?.count || '0', 10);

    // Count total users in organization
    const userCountResult = await query<{ count: string }>(
      `SELECT COUNT(*) as count
       FROM user_organizations
       WHERE organization_id = $1`,
      [req.organizationId]
    );

    const currentUsers = parseInt(userCountResult[0]?.count || '0', 10);

    // Calculate usage percentages
    const eventUsagePercent = subscription.maxEvents === -1 
      ? 0 
      : Math.round((eventsThisMonth / subscription.maxEvents) * 100);

    const userUsagePercent = subscription.maxUsers === -1 
      ? 0 
      : Math.round((currentUsers / subscription.maxUsers) * 100);

    // Determine if approaching limit (>= 80%)
    const approachingEventLimit = subscription.maxEvents !== -1 && eventUsagePercent >= 80;
    const approachingUserLimit = subscription.maxUsers !== -1 && userUsagePercent >= 80;

    return res.json({
      success: true,
      data: {
        subscription,
        usage: {
          events: {
            current: eventsThisMonth,
            limit: subscription.maxEvents,
            unlimited: subscription.maxEvents === -1,
            percentage: eventUsagePercent,
            remaining: subscription.maxEvents === -1 ? -1 : Math.max(0, subscription.maxEvents - eventsThisMonth),
            approachingLimit: approachingEventLimit,
            limitReached: subscription.maxEvents !== -1 && eventsThisMonth >= subscription.maxEvents,
          },
          users: {
            current: currentUsers,
            limit: subscription.maxUsers,
            unlimited: subscription.maxUsers === -1,
            percentage: userUsagePercent,
            remaining: subscription.maxUsers === -1 ? -1 : Math.max(0, subscription.maxUsers - currentUsers),
            approachingLimit: approachingUserLimit,
            limitReached: subscription.maxUsers !== -1 && currentUsers >= subscription.maxUsers,
          },
        },
        resetDate: new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString(), // First day of next month
      },
    });
  } catch (error) {
    logger.error('Get subscription usage error:', error);
    return res.status(500).json({ error: 'Failed to fetch subscription usage' });
  }
}

