ALTER TABLE public.program_registrations
  ADD COLUMN IF NOT EXISTS tag_notified_at timestamptz,
  ADD COLUMN IF NOT EXISTS tag_notice_seen_at timestamptz;