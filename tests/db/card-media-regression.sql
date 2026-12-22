BEGIN;
SET LOCAL ROLE service_role;
INSERT INTO public.card_media(id,card_id,slot,extension,state) VALUES
 ('10000000-0000-4000-8000-000000000001','private-a','profile','jpg','current'),
 ('10000000-0000-4000-8000-000000000002','public-a','profile','jpg','current'),
 ('10000000-0000-4000-8000-000000000003','public-a','profile','jpg','staged'),
 ('10000000-0000-4000-8000-000000000004','limited-b','profile','jpg','current');
INSERT INTO storage.objects(bucket_id,name) VALUES ('card-media','10000000-0000-4000-8000-000000000002.jpg');
RESET ROLE;

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub','',true);
DO $$
BEGIN
  IF (SELECT count(*) FROM public.card_media) <> 1 OR
     NOT EXISTS (SELECT 1 FROM public.card_media WHERE card_id='public-a' AND state='current') THEN
    RAISE EXCEPTION 'anonymous registry scope incorrect';
  END IF;
  IF EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id='card-media') THEN
    RAISE EXCEPTION 'anonymous direct storage read allowed';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id='card-images') THEN
    RAISE EXCEPTION 'existing public bucket read broken';
  END IF;
  BEGIN
    INSERT INTO storage.objects(bucket_id,name) VALUES ('card-media','untrusted.jpg');
    RAISE EXCEPTION 'anonymous direct storage insert allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
DO $$
DECLARE n int;
BEGIN
  IF (SELECT count(*) FROM public.card_media) <> 3 OR
     EXISTS (SELECT 1 FROM public.card_media WHERE card_id='limited-b') THEN
    RAISE EXCEPTION 'owner registry scope incorrect';
  END IF;
  BEGIN
    UPDATE public.card_media SET state='staged' WHERE card_id='public-a';
    RAISE EXCEPTION 'direct registry write allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.card_media(card_id,slot,extension) VALUES ('public-a','extra','png');
    RAISE EXCEPTION 'direct registry insert allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO storage.objects(bucket_id,name) VALUES ('card-media','owner-direct.jpg');
    RAISE EXCEPTION 'owner direct storage insert allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  IF EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id='card-media') THEN
    RAISE EXCEPTION 'owner direct storage read allowed';
  END IF;
  UPDATE storage.objects SET metadata='{"bad":true}' WHERE bucket_id='card-media';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'direct storage update allowed'; END IF;
  DELETE FROM storage.objects WHERE bucket_id='card-media';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'direct storage delete allowed'; END IF;
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
DO $$
BEGIN
  IF (SELECT count(*) FROM public.card_media) <> 2 OR
    EXISTS (SELECT 1 FROM public.card_media WHERE card_id='private-a' OR state='staged') THEN
    RAISE EXCEPTION 'other-user registry scope incorrect';
  END IF;
END $$;
RESET ROLE;

UPDATE public.cards SET visibility='private' WHERE id='public-a';
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub','',true);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.card_media) THEN
    RAISE EXCEPTION 'unpublished asset still visible';
  END IF;
END $$;
RESET ROLE;
DELETE FROM public.cards WHERE id='public-a';
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.card_media WHERE card_id='public-a') THEN
    RAISE EXCEPTION 'deleted card registry remains';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id='card-media') THEN
    RAISE EXCEPTION 'fixture expected physical object until separate cleanup';
  END IF;
  RAISE NOTICE 'PASS media registry visibility, staging, restrictive direct access, unpublish and deletion';
END $$;
ROLLBACK;
