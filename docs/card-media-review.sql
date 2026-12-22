-- Review candidate only. Not a migration. Do not apply to production.
-- First create the private card-media bucket through the Storage API in an isolated environment.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE public.card_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id text NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  slot text NOT NULL CHECK (length(slot) BETWEEN 1 AND 128),
  extension text NOT NULL CHECK (extension IN ('png','jpg','webp')),
  state text NOT NULL DEFAULT 'staged' CHECK (state IN ('staged','current')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX card_media_current_slot ON public.card_media(card_id, slot)
  WHERE state = 'current';
CREATE INDEX card_media_card_id ON public.card_media(card_id);
ALTER TABLE public.card_media ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.card_media FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.card_media TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.card_media TO service_role;

-- This table is server-written: clients cannot declare an asset current.
-- Existing limited visibility is owner-only (matches current cards RLS).
CREATE POLICY card_media_read ON public.card_media FOR SELECT TO anon, authenticated
USING (EXISTS (
  SELECT 1 FROM public.cards c
  WHERE c.id = card_media.card_id
    AND (c.user_id = (SELECT auth.uid())
      OR (c.visibility = 'public' AND card_media.state = 'current'))
));

-- No browser direct Storage operations, even if a future permissive policy is broader.
-- Storage service role bypasses RLS; the API must authorize via card_media first.
CREATE POLICY card_media_direct_read_guard ON storage.objects AS RESTRICTIVE
  FOR SELECT TO anon, authenticated USING (bucket_id <> 'card-media');
CREATE POLICY card_media_direct_insert_guard ON storage.objects AS RESTRICTIVE
  FOR INSERT TO anon, authenticated WITH CHECK (bucket_id <> 'card-media');
CREATE POLICY card_media_direct_update_guard ON storage.objects AS RESTRICTIVE
  FOR UPDATE TO anon, authenticated USING (bucket_id <> 'card-media')
  WITH CHECK (bucket_id <> 'card-media');
CREATE POLICY card_media_direct_delete_guard ON storage.objects AS RESTRICTIVE
  FOR DELETE TO anon, authenticated USING (bucket_id <> 'card-media');

COMMIT;
