-- Review candidate only: NOT an automatic migration.
-- Apply only after isolated API verification, dependency review and release approval.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- Remove both table-wide and explicit column UPDATE grants.
REVOKE UPDATE ON TABLE public.users FROM PUBLIC, anon, authenticated;
DO $$
DECLARE cols text;
BEGIN
  SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position)
    INTO cols FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'users';
  IF cols IS NULL THEN RAISE EXCEPTION 'public.users missing'; END IF;
  EXECUTE format('REVOKE UPDATE (%s) ON TABLE public.users FROM PUBLIC, anon, authenticated', cols);
END $$;
GRANT UPDATE (username_slug) ON TABLE public.users TO authenticated;

ALTER POLICY "users: update own" ON public.users
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- Fail atomically if an inherited or unexpected grant remains.
DO $$
DECLARE col text; r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    FOR col IN SELECT column_name FROM information_schema.columns
      WHERE table_schema='public' AND table_name='users'
        AND (r='anon' OR column_name <> 'username_slug')
    LOOP
      IF has_column_privilege(r,'public.users',col,'UPDATE') THEN
        RAISE EXCEPTION 'Unexpected UPDATE permission: % %',r,col;
      END IF;
    END LOOP;
  END LOOP;
  IF NOT has_column_privilege('authenticated','public.users','username_slug','UPDATE') THEN
    RAISE EXCEPTION 'Missing username_slug UPDATE permission';
  END IF;
  FOREACH col IN ARRAY ARRAY['role','plan','plan_expires_at','free_explore_count','free_explore_reset_month'] LOOP
    IF NOT has_column_privilege('service_role','public.users',col,'UPDATE') THEN
      RAISE EXCEPTION 'Missing service_role UPDATE permission: %',col;
    END IF;
  END LOOP;
  IF NOT has_table_privilege('anon','public.users','SELECT')
    OR NOT has_table_privilege('authenticated','public.users','SELECT') THEN
    RAISE EXCEPTION 'Existing SELECT permission lost';
  END IF;
END $$;
COMMIT;
