import { pool } from '../config/database';
import logger from '../utils/logger';
import crypto from 'crypto';

interface Badge {
  id: string;
  organization_id: string;
  /** Only "measured": the badge states what was measured, never a neutrality or certification claim. */
  badge_type: 'measured';
  level: 'bronze' | 'silver' | 'gold' | 'platinum';
  metrics: {
    events_measured: number;
    total_measured_kg: number;
    retired_credits_t: number;
    avg_data_quality: number | null;
  };
  verification_code: string;
  issued_at: string;
  expires_at: string | null;
  is_active: boolean;
}

interface EmbedCode {
  html: string;
  javascript: string;
  css: string;
  preview_url: string;
}

class BadgeService {
  /**
   * Generate a sustainability badge for an organization
   */
  async generateBadge(organizationId: string): Promise<Badge> {
    try {
      // Get organization metrics
      const metrics = await this.getOrganizationMetrics(organizationId);

      // Determine badge type and level
      const { badge_type, level } = this.determineBadgeLevel(metrics);

      // Generate verification code
      const verification_code = this.generateVerificationCode(organizationId);

      // Create badge
      const badge: Badge = {
        id: `BADGE-${Date.now()}`,
        organization_id: organizationId,
        badge_type,
        level,
        metrics,
        verification_code,
        issued_at: new Date().toISOString(),
        expires_at: null, // Badges don't expire unless revoked
        is_active: true,
      };

      // Save to database
      await pool.query(`
        INSERT INTO sustainability_badges 
        (id, organization_id, badge_type, level, metrics, verification_code, issued_at, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (organization_id) 
        DO UPDATE SET 
          badge_type = $3,
          level = $4,
          metrics = $5,
          verification_code = $6,
          issued_at = $7,
          is_active = $8
      `, [
        badge.id,
        badge.organization_id,
        badge.badge_type,
        badge.level,
        JSON.stringify(badge.metrics),
        badge.verification_code,
        badge.issued_at,
        badge.is_active,
      ]);

      logger.info('Badge generated', { badge_id: badge.id, organization_id: organizationId });

      return badge;
    } catch (error: any) {
      logger.error('Badge generation failed', { error: error.message, organizationId });
      throw new Error('Failed to generate badge');
    }
  }

  /**
   * Get embeddable code for a badge
   */
  async getEmbedCode(badgeId: string, options?: {
    theme?: 'light' | 'dark';
    size?: 'small' | 'medium' | 'large';
    show_metrics?: boolean;
  }): Promise<EmbedCode> {
    const theme = options?.theme || 'light';
    const size = options?.size || 'medium';
    const showMetrics = options?.show_metrics ?? true;

    const sizeMap = {
      small: { width: 150, height: 150 },
      medium: { width: 250, height: 250 },
      large: { width: 350, height: 350 },
    };

    const dimensions = sizeMap[size];
    const baseUrl = process.env.FRONTEND_URL || 'https://ecobserve.com';

    const r = await pool.query('SELECT * FROM sustainability_badges WHERE id = $1 AND is_active = true', [badgeId]);
    if (!r.rows.length) throw new Error('Badge not found');
    const b = r.rows[0];
    const m = typeof b.metrics === 'string' ? JSON.parse(b.metrics) : b.metrics;
    const dark = theme === 'dark';
    const css = `.ecobserve-badge{font-family:system-ui,sans-serif;width:${dimensions.width}px;min-height:${Math.round(dimensions.height / 2)}px;border-radius:12px;padding:14px;box-sizing:border-box;background:${dark ? '#12302a' : '#f3faf6'};color:${dark ? '#e8f5ee' : '#12302a'};border:1px solid ${dark ? '#2d5a4e' : '#cfe6da'}}.ecobserve-badge a{color:inherit}`;
    const metricsHtml = showMetrics
      ? `<p style="margin:6px 0 0;font-size:13px">${m.events_measured} events measured · ${Math.round(m.total_measured_kg / 100) / 10} t CO₂e measured${m.retired_credits_t > 0 ? ` · ${m.retired_credits_t} t of credits retired` : ''}</p>`
      : '';
    const html = `<!-- EcobServe badge: states what was measured. Not a certification or a carbon-neutral claim. -->
<div class="ecobserve-badge"><strong>Measured with EcobServe</strong> <span style="text-transform:capitalize">· ${b.level}</span>${metricsHtml}
<p style="margin:6px 0 0;font-size:11px"><a href="${baseUrl}/verify/${b.verification_code}" target="_blank" rel="noopener">Verify</a></p></div>`;

    return {
      html,
      javascript: '',
      css,
      preview_url: `${baseUrl}/verify/${b.verification_code}`,
    };
  }

  /**
   * Get organization metrics for badge calculation
   */
  private async getOrganizationMetrics(organizationId: string) {
    // Real figures only: events with a saved calculation, their measured total, credits that are
    // actually retired on a registry, and the average data-quality score of detailed results.
    const result = await pool.query(`
      WITH latest_v2 AS (
        SELECT DISTINCT ON (event_id) event_id, total_kg, data_quality_score
          FROM event_footprints WHERE organization_id = $1 ORDER BY event_id, created_at DESC
      )
      SELECT
        COUNT(*) FILTER (WHERE v2.total_kg IS NOT NULL OR ecd.carbon_kg IS NOT NULL)::int AS events_measured,
        COALESCE(SUM(COALESCE(v2.total_kg, ecd.carbon_kg)), 0)::float AS total_measured_kg,
        AVG(v2.data_quality_score)::float AS avg_data_quality,
        (SELECT COALESCE(SUM(tons_purchased), 0)::float FROM offset_purchases
          WHERE organization_id = $1 AND status = 'retired' AND registry_retirement_serial IS NOT NULL) AS retired_credits_t
      FROM events e
      LEFT JOIN latest_v2 v2 ON v2.event_id = e.id
      LEFT JOIN event_carbon_data ecd ON ecd.event_id = e.id
      WHERE e.organization_id = $1
    `, [organizationId]);
    const d = result.rows[0];
    return {
      events_measured: d.events_measured,
      total_measured_kg: Math.round(d.total_measured_kg),
      retired_credits_t: Math.round(d.retired_credits_t * 1000) / 1000,
      avg_data_quality: d.avg_data_quality === null ? null : Math.round(d.avg_data_quality),
    };
  }

  /**
   * Determine badge type and level based on metrics
   */
  private determineBadgeLevel(metrics: Badge['metrics']): { badge_type: Badge['badge_type']; level: Badge['level'] } {
    // Level reflects how much and how well the organisation measures, not a claim about impact.
    const n = metrics.events_measured;
    const q = metrics.avg_data_quality ?? 0;
    let level: Badge['level'] = 'bronze';
    if (n >= 20 && q >= 70) level = 'platinum';
    else if (n >= 10 && q >= 50) level = 'gold';
    else if (n >= 5) level = 'silver';
    return { badge_type: 'measured', level };
  }

  /**
   * Generate verification code
   */
  private generateVerificationCode(organizationId: string): string {
    return crypto.randomBytes(8).toString('hex').toUpperCase();
  }

  /**
   * Verify a badge
   */
  async verifyBadge(verificationCode: string): Promise<Badge | null> {
    const result = await pool.query(`
      SELECT * FROM sustainability_badges
      WHERE verification_code = $1 AND is_active = true
    `, [verificationCode]);

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return {
      ...row,
      metrics: typeof row.metrics === 'string' ? JSON.parse(row.metrics) : row.metrics,
    };
  }
}

export default new BadgeService();

