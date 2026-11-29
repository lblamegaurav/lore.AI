-- ============================================================================
-- Lore AI - Support Demo Lawyer Assignment Metadata on Cases
-- Ensures demo lawyer selections never store fake user IDs in lawyer_id.
-- ============================================================================

alter table public.cases
  add column if not exists demo_lawyer_name text,
  add column if not exists demo_lawyer_meta jsonb;
