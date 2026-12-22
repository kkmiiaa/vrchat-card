-- Run only against the synthetic fixture, after applying the reviewed hotfix.
-- Every failed assertion raises an error and makes psql / CI fail.
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
DO $$
DECLARE
  affected int;
  col text;
  bucket text;
  own_path text := '00000000-0000-4000-8000-000000000001/test.png';
  foreign_path text := '00000000-0000-4000-8000-000000000002/unauthorized.png';
BEGIN
  UPDATE public.users SET username_slug='fixture-a-updated'
    WHERE id=auth.uid();
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 1 THEN RAISE EXCEPTION 'Own slug update failed'; END IF;
  UPDATE public.users SET username_slug='bad-slug'
    WHERE id='00000000-0000-4000-8000-000000000002';
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 0 THEN RAISE EXCEPTION 'Foreign slug update allowed'; END IF;

  FOREACH col IN ARRAY ARRAY['id','role','plan','plan_expires_at','created_at','updated_at','free_explore_count','free_explore_reset_month'] LOOP
    BEGIN
      EXECUTE format('UPDATE public.users SET %I = %I WHERE id = auth.uid()', col, col);
      RAISE EXCEPTION 'Forbidden column update allowed: %', col;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END LOOP;

  FOREACH bucket IN ARRAY ARRAY['avatars','card-images'] LOOP
    INSERT INTO storage.objects (bucket_id,name,metadata) VALUES (bucket,own_path,'{"v":1}');
    INSERT INTO storage.objects (bucket_id,name,metadata) VALUES (bucket,own_path,'{"v":2}')
      ON CONFLICT (bucket_id,name) DO UPDATE SET metadata=excluded.metadata;
    IF NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id=bucket AND name=own_path AND metadata='{"v":2}') THEN
      RAISE EXCEPTION 'Own upsert failed: %', bucket;
    END IF;
    BEGIN
      INSERT INTO storage.objects (bucket_id,name) VALUES (bucket,foreign_path);
      RAISE EXCEPTION 'Foreign storage insert allowed: %', bucket;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
      INSERT INTO storage.objects (bucket_id,name) VALUES (bucket,'root.png');
      RAISE EXCEPTION 'Root storage insert allowed: %', bucket;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
      UPDATE storage.objects SET name=foreign_path WHERE bucket_id=bucket AND name=own_path;
      RAISE EXCEPTION 'Foreign path move allowed: %', bucket;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    UPDATE storage.objects SET metadata='{"bad":true}'
      WHERE bucket_id=bucket AND name LIKE '00000000-0000-4000-8000-000000000002/%';
    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected <> 0 THEN RAISE EXCEPTION 'Foreign update allowed: %', bucket; END IF;
    DELETE FROM storage.objects
      WHERE bucket_id=bucket AND name LIKE '00000000-0000-4000-8000-000000000002/%';
    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected <> 0 THEN RAISE EXCEPTION 'Foreign delete allowed: %', bucket; END IF;
    DELETE FROM storage.objects WHERE bucket_id=bucket AND name=own_path;
    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected <> 1 THEN RAISE EXCEPTION 'Own delete failed: %', bucket; END IF;
  END LOOP;
  RAISE NOTICE 'PASS authenticated own/foreign slug, protected columns, both storage buckets, upsert and delete';
END $$;
RESET ROLE;

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub','',true);
SELECT set_config('request.jwt.claims','',true);
DO $$
DECLARE bucket text;
BEGIN
  BEGIN
    UPDATE public.users SET username_slug='anonymous-change';
    RAISE EXCEPTION 'Anonymous slug update allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  FOREACH bucket IN ARRAY ARRAY['avatars','card-images'] LOOP
    IF NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id=bucket) THEN
      RAISE EXCEPTION 'Existing public object read lost: %', bucket;
    END IF;
    BEGIN
      INSERT INTO storage.objects (bucket_id,name) VALUES (bucket,'anonymous.png');
      RAISE EXCEPTION 'Anonymous storage insert allowed: %', bucket;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END LOOP;
  RAISE NOTICE 'PASS anonymous denial and existing public read';
END $$;
RESET ROLE;

SET LOCAL ROLE service_role;
DO $$
DECLARE affected int;
BEGIN
  UPDATE public.users SET plan='pro', role='admin', free_explore_count=2
    WHERE id='00000000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 1 THEN RAISE EXCEPTION 'Service role update failed'; END IF;
  INSERT INTO storage.objects (bucket_id,name) VALUES ('card-images','server/generated.png');
  DELETE FROM storage.objects WHERE bucket_id='card-images' AND name='server/generated.png';
  RAISE NOTICE 'PASS service role operations';
END $$;
RESET ROLE;

-- Test trigger execution separately from the function's direct EXECUTE grant.
SET LOCAL ROLE supabase_auth_admin;
INSERT INTO auth.users (id) VALUES ('00000000-0000-4000-8000-000000000003');
RESET ROLE;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users u JOIN public.profiles p ON p.user_id=u.id
       WHERE u.id='00000000-0000-4000-8000-000000000003' AND u.role='user' AND u.plan='free') THEN
    RAISE EXCEPTION 'Auth trigger bootstrap failed';
  END IF;
  IF has_function_privilege('anon','public.handle_new_user()','EXECUTE')
    OR has_function_privilege('authenticated','public.handle_new_user()','EXECUTE') THEN
    RAISE EXCEPTION 'Direct trigger function grant still exists';
  END IF;
  RAISE NOTICE 'PASS auth trigger after EXECUTE revocation';
END $$;
ROLLBACK;
