-- P0 access-control hotfix (reviewed execution only, NOT a migration).
-- Apply to an isolated copy first. See docs/security-p0.md.
-- Do not run via db push; migration history needs reconciliation first.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- Remove table-wide and any explicit column UPDATE grants before allowlisting.
REVOKE UPDATE ON TABLE public.users FROM PUBLIC, anon, authenticated;
DO $$
DECLARE
  cols text;
BEGIN
  SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position)
    INTO cols
    FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'users';
  IF cols IS NULL THEN RAISE EXCEPTION 'public.users missing'; END IF;
  EXECUTE format('REVOKE UPDATE (%s) ON TABLE public.users FROM PUBLIC, anon, authenticated', cols);
END $$;
GRANT UPDATE (username_slug) ON TABLE public.users TO authenticated;

ALTER POLICY "users: update own" ON public.users
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- Preserve existing public delivery and owner upserts; restrict new uploads.
ALTER POLICY "avatars_owner_insert" ON storage.objects
  TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
ALTER POLICY "card_images_insert" ON storage.objects
  TO authenticated
  WITH CHECK (bucket_id = 'card-images' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

-- The bootstrap function is only used by the existing auth trigger.
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Assertions run before COMMIT; any failure rolls back the transaction.
DO $$
DECLARE
  col text;
  r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    FOR col IN SELECT column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'users'
        AND (column_name <> 'username_slug' OR r = 'anon')
    LOOP
      IF has_column_privilege(r, 'public.users', col, 'UPDATE') THEN
        RAISE EXCEPTION 'Unexpected UPDATE permission: % %', r, col;
      END IF;
    END LOOP;
    IF has_function_privilege(r, 'public.handle_new_user()', 'EXECUTE') THEN
      RAISE EXCEPTION 'Unexpected bootstrap execute permission: %', r;
    END IF;
  END LOOP;
  IF NOT has_column_privilege('authenticated', 'public.users', 'username_slug', 'UPDATE') THEN
    RAISE EXCEPTION 'Missing username_slug update permission';
  END IF;
  IF NOT has_column_privilege('service_role', 'public.users', 'role', 'UPDATE')
    OR NOT has_column_privilege('service_role', 'public.users', 'plan', 'UPDATE') THEN
    RAISE EXCEPTION 'Missing service-role management permission';
  END IF;
END $$;

COMMIT;
