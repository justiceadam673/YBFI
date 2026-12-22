-- Close public access to member and donor data, and make the database (not the
-- shared page passwords) decide who is an admin. Admin means a row in
-- public.user_roles with role = 'admin'.
--
-- Before running: make sure every person who manages content has that role.

-- Remove every existing policy on the tables below, so a policy created outside
-- the migration history (visions_dreams has none here) cannot keep them open.
DO $$
DECLARE p record;
BEGIN
  FOR p IN
    SELECT policyname, tablename FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('donations', 'questions', 'profiles', 'prayer_requests',
                        'announcements', 'messages', 'blog_posts', 'books',
                        'gallery_images', 'visions_dreams')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, p.tablename);
  END LOOP;
END $$;

ALTER TABLE public.visions_dreams ENABLE ROW LEVEL SECURITY;

-- Donations: anyone can record one, only admins can read donor details.
CREATE POLICY "Anyone can record a pending donation" ON public.donations
  FOR INSERT WITH CHECK (status = 'pending');
CREATE POLICY "Admins can view donations" ON public.donations
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Questions hold email addresses and are only read on the admin page.
CREATE POLICY "Anyone can ask a question" ON public.questions
  FOR INSERT WITH CHECK (answer IS NULL AND answered_at IS NULL);
CREATE POLICY "Admins can view questions" ON public.questions
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can answer questions" ON public.questions
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Profiles hold phone numbers and locations.
CREATE POLICY "Members view their own profile, admins view all" ON public.profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users can update their own profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can insert their own profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Prayer requests: members only, and the only thing they can change is the count.
CREATE POLICY "Members can view prayer requests" ON public.prayer_requests
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Members can add prayer requests" ON public.prayer_requests
  FOR INSERT TO authenticated WITH CHECK (prayer_count = 0);
CREATE POLICY "Members can pray for a request" ON public.prayer_requests
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
REVOKE UPDATE ON public.prayer_requests FROM anon, authenticated;
GRANT UPDATE (prayer_count) ON public.prayer_requests TO authenticated;

-- Visions and dreams: members only. The table does not record who wrote an
-- entry, so members can still edit each other's entries.
CREATE POLICY "Members can view visions and dreams" ON public.visions_dreams
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Members can add visions and dreams" ON public.visions_dreams
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Members can edit visions and dreams" ON public.visions_dreams
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Members can delete visions and dreams" ON public.visions_dreams
  FOR DELETE TO authenticated USING (true);

-- Published content: still readable by anyone, but only admins can change it.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['announcements', 'messages', 'blog_posts', 'books', 'gallery_images']
  LOOP
    EXECUTE format('CREATE POLICY "Anyone can view" ON public.%I FOR SELECT USING (true)', t);
    EXECUTE format('CREATE POLICY "Admins can add" ON public.%I FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), ''admin''))', t);
    EXECUTE format('CREATE POLICY "Admins can delete" ON public.%I FOR DELETE TO authenticated USING (public.has_role(auth.uid(), ''admin''))', t);
  END LOOP;
END $$;

-- Files: uploads to the published-content buckets are for admins only, and
-- visitors who are not signed in can no longer add or delete vision files.
DROP POLICY IF EXISTS "Authenticated users can upload gallery images" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload to gallery" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload to messages" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload book covers" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload book files" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload visions backgrounds" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can delete visions backgrounds" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload visions audio" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can delete visions audio" ON storage.objects;

CREATE POLICY "Admins can upload published content" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('gallery', 'messages', 'book-covers', 'book-files')
              AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Members can upload vision files" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('visions-backgrounds', 'visions-audio'));

-- Registrations: members could approve their own tag, change their own role, or
-- register past the participant limit. Admins and server code are unaffected.
CREATE OR REPLACE FUNCTION public.guard_program_registration()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  seats integer;
  photo text;
  seen timestamptz;
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    photo := NEW.photo_url;
    seen := NEW.tag_notice_seen_at;
    NEW := OLD;
    NEW.photo_url := photo;
    NEW.tag_notice_seen_at := seen;
    RETURN NEW;
  END IF;

  NEW.status := 'registered';
  NEW.tag_status := 'pending';
  NEW.tag_sent_at := NULL;
  NEW.tag_notified_at := NULL;
  NEW.tag_notice_seen_at := NULL;

  -- Lock the program row so two people cannot take the last place together.
  SELECT max_participants INTO seats FROM programs WHERE id = NEW.program_id FOR UPDATE;
  IF seats IS NOT NULL
     AND (SELECT count(*) FROM program_registrations WHERE program_id = NEW.program_id) >= seats THEN
    RAISE EXCEPTION 'This program is full.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_program_registration ON public.program_registrations;
CREATE TRIGGER guard_program_registration
  BEFORE INSERT OR UPDATE ON public.program_registrations
  FOR EACH ROW EXECUTE FUNCTION public.guard_program_registration();
