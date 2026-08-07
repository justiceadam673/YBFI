ALTER TABLE public.program_registrations
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'Participant',
  ADD COLUMN IF NOT EXISTS tag_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS tag_sent_at timestamptz;