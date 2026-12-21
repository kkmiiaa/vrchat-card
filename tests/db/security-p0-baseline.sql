-- Negative controls: reproduce the pre-fix behavior on synthetic data.
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
DO $$
DECLARE affected int;
BEGIN
  UPDATE public.users SET plan='pro' WHERE id=auth.uid();
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 1 THEN RAISE EXCEPTION 'Fixture does not reproduce unrestricted plan update'; END IF;
  INSERT INTO storage.objects (bucket_id,name) VALUES ('avatars','00000000-0000-4000-8000-000000000002/pre-fix.png');
  INSERT INTO storage.objects (bucket_id,name) VALUES ('card-images','00000000-0000-4000-8000-000000000002/pre-fix.png');
END $$;
RESET ROLE;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub','',true);
INSERT INTO storage.objects (bucket_id,name) VALUES ('avatars','pre-fix-anonymous.png'),('card-images','pre-fix-anonymous.png');
RESET ROLE;
DO $$
BEGIN
  IF NOT has_function_privilege('anon','public.handle_new_user()','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.handle_new_user()','EXECUTE') THEN
    RAISE EXCEPTION 'Fixture does not reproduce trigger function grants';
  END IF;
  RAISE NOTICE 'PASS negative controls: fixture reproduces pre-fix permissions';
END $$;
ROLLBACK;
