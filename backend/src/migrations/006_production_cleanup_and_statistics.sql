-- Migration: production_cleanup_and_statistics
-- Created: Sat 21 Mar 2026 18:13:50 SAST
-- Description: Production cleanup - Remove all dummy/mock data and create platform_statistics table

-- ============================================
-- UP Migration
-- ============================================

-- 1. Create platform_statistics table for admin-managed global stats
CREATE TABLE IF NOT EXISTS platform_statistics (
    id INTEGER PRIMARY KEY DEFAULT 1,
    events_tracked INTEGER DEFAULT 0,
    co2_offset_kg DECIMAL(15, 2) DEFAULT 0,
    planners_active INTEGER DEFAULT 0,
    avg_satisfaction INTEGER DEFAULT 0,
    countries INTEGER DEFAULT 0,
    trees_planted INTEGER DEFAULT 0,
    water_saved_liters DECIMAL(15, 2) DEFAULT 0,
    events_this_month INTEGER DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT single_row_check CHECK (id = 1)
);

-- Insert initial row with all zeros (clean slate for production)
INSERT INTO platform_statistics (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 2. (Removed) This step used to run TRUNCATE TABLE events CASCADE and reset sequences
-- to clear pre-launch test data. It has been removed so that this migration can never wipe
-- customer events, for example if the migrations table is reset or the file is re-run against
-- a restored database. Environments that already applied 006 are unaffected, because the
-- runner skips migrations by filename. (production plan P0-19)

-- ============================================
-- Rollback (for reference - not auto-executed)
-- ============================================

-- To rollback this migration:
-- DROP TABLE IF EXISTS platform_statistics;
-- Note: Data cleanup cannot be rolled back - ensure you have backups!

