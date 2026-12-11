-- Lists organisations with legacy offset "purchases" that were never paid (voided by migration 025).
-- Run against production, then contact each organisation (see production plan P0-06):
--   psql "$DATABASE_URL" -f backend/scripts/audit-offset-purchases.sql
SELECT o.name AS organisation,
       u.email AS owner_email,
       COUNT(*) AS voided_purchases,
       SUM(p.tons_purchased) AS tonnes_claimed,
       MIN(p.created_at) AS first_purchase,
       MAX(p.created_at) AS last_purchase
  FROM offset_purchases p
  JOIN organizations o ON o.id = p.organization_id
  LEFT JOIN user_organizations uo ON uo.organization_id = o.id AND uo.is_owner
  LEFT JOIN users u ON u.id = uo.user_id
 WHERE p.status = 'void_unpaid'
 GROUP BY o.name, u.email
 ORDER BY last_purchase DESC;
