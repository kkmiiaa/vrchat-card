-- Synthetic card rows only. Run after security-p0-fixture.sql.
CREATE TABLE public.cards (
  id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  visibility text NOT NULL
);
ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.cards TO anon, authenticated, service_role;
CREATE POLICY "cards: select public" ON public.cards FOR SELECT
USING (visibility = 'public' OR auth.uid() = user_id);
INSERT INTO public.cards VALUES
 ('private-a','00000000-0000-4000-8000-000000000001','private'),
 ('public-a','00000000-0000-4000-8000-000000000001','public'),
 ('limited-b','00000000-0000-4000-8000-000000000002','limited');

-- Simulate a permissive policy accidentally added later: restrictive guards must still win.
CREATE POLICY fixture_broad_storage_read ON storage.objects FOR SELECT TO anon,authenticated USING (true);
CREATE POLICY fixture_broad_storage_insert ON storage.objects FOR INSERT TO anon,authenticated WITH CHECK (true);
CREATE POLICY fixture_broad_storage_update ON storage.objects FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY fixture_broad_storage_delete ON storage.objects FOR DELETE TO authenticated USING (true);
