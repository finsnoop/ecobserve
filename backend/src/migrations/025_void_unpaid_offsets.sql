-- Migration 025: void legacy offset purchases that were never paid (production plan P0-06).
-- The pre-review flow recorded purchases as 'completed' without taking payment or retiring
-- credits. They must never be presented as real credits. The rows are kept for audit, with
-- status 'void_unpaid'; scripts/audit-offset-purchases.sql lists affected organisations.
UPDATE offset_purchases
   SET status = 'void_unpaid',
       metadata = COALESCE(metadata, '{}'::jsonb) || '{"voided": "legacy purchase recorded without payment (migration 025)"}'::jsonb
 WHERE status = 'completed' AND payment_reference IS NULL;
