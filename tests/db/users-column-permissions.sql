-- Isolated PostgreSQL fixture; never run against Supabase production.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
CREATE TABLE public.users (
  id uuid PRIMARY KEY,
  username_slug text NOT NULL UNIQUE,
  plan text NOT NULL DEFAULT 'free',
  plan_expires_at timestamptz,
  role text NOT NULL DEFAULT 'user',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  free_explore_count integer NOT NULL DEFAULT 0,
  free_explore_reset_month text
);
CREATE FUNCTION public.update_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
CREATE TRIGGER users_updated_at BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE ON public.users TO anon, authenticated, service_role;
GRANT UPDATE (plan) ON public.users TO authenticated;
CREATE POLICY "users: select public" ON public.users FOR SELECT USING (true);
CREATE POLICY "users: update own" ON public.users FOR UPDATE USING (auth.uid() = id);
INSERT INTO public.users(id,username_slug) VALUES
  ('00000000-0000-4000-8000-000000000001','fixture-a'),
  ('00000000-0000-4000-8000-000000000002','fixture-b');
-- Negative control: prove the synthetic fixture reproduces the original permission gap.
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
DO $$
DECLARE n int;
BEGIN
  UPDATE public.users SET plan='pro',role='admin' WHERE id=auth.uid();
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>1 THEN RAISE EXCEPTION 'Baseline does not reproduce permission gap'; END IF;
END $$;
ROLLBACK;

-- psql relative include path; no production credentials or data involved.
\ir ../../docs/users-column-permissions-review.sql

BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
DO $$
DECLARE n int; col text;
BEGIN
  IF (SELECT count(*) FROM public.users)<>2 THEN RAISE EXCEPTION 'Public lookup broken'; END IF;
  UPDATE public.users SET username_slug='fixture-a-updated' WHERE id=auth.uid();
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>1 THEN RAISE EXCEPTION 'Own slug update failed'; END IF;
  UPDATE public.users SET username_slug='bad-slug'
    WHERE id='00000000-0000-4000-8000-000000000002';
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>0 THEN RAISE EXCEPTION 'Foreign slug update allowed'; END IF;
  FOREACH col IN ARRAY ARRAY['id','plan','plan_expires_at','role','created_at','updated_at','free_explore_count','free_explore_reset_month'] LOOP
    BEGIN
      EXECUTE format('UPDATE public.users SET %I = %I WHERE id=auth.uid()',col,col);
      RAISE EXCEPTION 'Forbidden column update allowed: %',col;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END LOOP;
  RAISE NOTICE 'PASS owner slug, foreign slug denial, protected columns, public lookup';
END $$;
RESET ROLE;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub','',true);
DO $$
BEGIN
  IF (SELECT count(*) FROM public.users)<>2 THEN RAISE EXCEPTION 'Anonymous lookup broken'; END IF;
  BEGIN
    UPDATE public.users SET username_slug='bad-anon';
    RAISE EXCEPTION 'Anonymous update allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RAISE NOTICE 'PASS anonymous lookup and update denial';
END $$;
RESET ROLE;
SET LOCAL ROLE service_role;
DO $$
DECLARE n int;
BEGIN
  UPDATE public.users SET plan='pro',role='admin',plan_expires_at=now(),
    free_explore_count=2,free_explore_reset_month='2026-12'
    WHERE id='00000000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>1 THEN RAISE EXCEPTION 'Server administration broken'; END IF;
  RAISE NOTICE 'PASS service-role management';
END $$;
RESET ROLE;
ROLLBACK;
