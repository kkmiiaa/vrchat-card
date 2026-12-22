-- Reproduce relevant production PostgreSQL 17 schema/policies using synthetic rows only.
-- This is deliberately NOT a Supabase instance or a migration.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE ROLE supabase_auth_admin NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA storage;
GRANT USAGE ON SCHEMA auth, storage TO anon, authenticated, service_role;
GRANT USAGE ON SCHEMA auth TO supabase_auth_admin;

CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;
CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
  SELECT (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1)-1]
$$;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
GRANT INSERT ON auth.users TO supabase_auth_admin;
CREATE TABLE public.users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username_slug text NOT NULL UNIQUE,
  plan text NOT NULL DEFAULT 'free',
  plan_expires_at timestamptz,
  role text NOT NULL DEFAULT 'user',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  free_explore_count integer NOT NULL DEFAULT 0,
  free_explore_reset_month text
);
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  display_name text,
  avatar_url text,
  bio text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.users TO anon, authenticated, service_role;
CREATE POLICY "users: select public" ON public.users FOR SELECT USING (true);
CREATE POLICY "users: update own" ON public.users FOR UPDATE USING (auth.uid() = id);
-- Explicit grant in addition to table-wide grant tests the hotfix's column revocation.
GRANT UPDATE (plan) ON public.users TO authenticated;

CREATE FUNCTION public.generate_slug() RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  chars text := 'abcdefghijklmnopqrstuvwxyz0123456789';
  result text := '';
  i int;
BEGIN
  FOR i IN 1..8 LOOP
    result := result || substr(chars, floor(random() * length(chars) + 1)::int, 1);
  END LOOP;
  RETURN result;
END
$$;
CREATE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  new_slug text;
BEGIN
  BEGIN
    LOOP
      new_slug := generate_slug();
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.users WHERE username_slug = new_slug);
    END LOOP;
    INSERT INTO public.users (id, username_slug) VALUES (new.id, new_slug);
    INSERT INTO public.profiles (user_id) VALUES (new.id);
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  RETURN new;
END
$$;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO anon, authenticated, service_role;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
CREATE FUNCTION public.update_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END
$$;
CREATE TRIGGER users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TABLE storage.objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id text NOT NULL,
  name text NOT NULL,
  metadata jsonb,
  UNIQUE (bucket_id, name)
);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT ALL ON storage.objects TO anon, authenticated, service_role;
CREATE POLICY avatars_owner_insert ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'avatars');
CREATE POLICY avatars_owner_update ON storage.objects FOR UPDATE USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY avatars_owner_delete ON storage.objects FOR DELETE USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY avatars_public_read ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY card_images_insert ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'card-images');
CREATE POLICY card_images_update ON storage.objects FOR UPDATE USING (bucket_id = 'card-images' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY card_images_delete ON storage.objects FOR DELETE USING (bucket_id = 'card-images' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY card_images_select ON storage.objects FOR SELECT USING (bucket_id = 'card-images');
CREATE POLICY template_samples_select ON storage.objects FOR SELECT USING (bucket_id = 'template-samples');

INSERT INTO auth.users (id) VALUES ('00000000-0000-4000-8000-000000000001'), ('00000000-0000-4000-8000-000000000002');
UPDATE public.users SET username_slug = 'fixture-a' WHERE id = '00000000-0000-4000-8000-000000000001';
UPDATE public.users SET username_slug = 'fixture-b' WHERE id = '00000000-0000-4000-8000-000000000002';
INSERT INTO storage.objects (bucket_id,name) VALUES
 ('avatars','00000000-0000-4000-8000-000000000002/avatar.png'),
 ('card-images','00000000-0000-4000-8000-000000000002/card.png');
