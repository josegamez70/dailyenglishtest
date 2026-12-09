-- When a saved word was last answered in a quiz.
-- A site deploy does not apply this. Run it in Supabase after it is approved.
-- Safe to run more than once. Adds one nullable column and does not backfill.
-- The existing saved_vocabulary_own policy is FOR ALL on the owner's row, so the
-- owner can update this column without a new policy.

ALTER TABLE public.saved_vocabulary ADD COLUMN IF NOT EXISTS last_tested_at timestamptz NULL;
