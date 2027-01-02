-- vaacard 次期物理設計レビュー用。migration ではない。
-- PostgreSQL / Supabase。既存 public.users(id uuid) と auth を利用する。
-- 空の検証 DB にのみ適用すること。既存 DB・本番への適用は禁止。
BEGIN;
CREATE SCHEMA vaacard_next;
SET LOCAL search_path = vaacard_next, public;

-- 管理権限：個人が複数の役割を持つ。運営が付与。開発者は DB migration / deploy 権限。
CREATE TABLE account_roles (
  account_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('operator','template_creator')),
  granted_at timestamptz NOT NULL DEFAULT now(),
  granted_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  PRIMARY KEY (account_id, role)
);

-- 開発者のコードレジストリの不変な manifest。実行コードは保存しない。
CREATE TABLE data_types (
  key text NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  storage_kind text NOT NULL CHECK (storage_kind IN
    ('text','number','boolean','date','choice','choices','asset','assets','texts')),
  ordered boolean NOT NULL DEFAULT false,
  fixed_unit text,
  permits_field_unit boolean NOT NULL DEFAULT false,
  numeric_min numeric,
  numeric_max numeric,
  operators text[] NOT NULL DEFAULT '{}',
  value_schema jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(value_schema) = 'object'),
  deprecated_at timestamptz,
  PRIMARY KEY (key, version),
  UNIQUE (key, version, storage_kind),
  CHECK (NOT ordered OR storage_kind IN ('choice','choices')),
  CHECK (fixed_unit IS NULL OR NOT permits_field_unit),
  CHECK ((fixed_unit IS NULL AND NOT permits_field_unit AND numeric_min IS NULL AND numeric_max IS NULL)
    OR storage_kind = 'number'),
  CHECK (numeric_min IS NULL OR numeric_max IS NULL OR numeric_min <= numeric_max)
);
CREATE TABLE input_components (
  key text NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  compatibility jsonb NOT NULL CHECK (jsonb_typeof(compatibility) = 'object'),
  config_schema jsonb NOT NULL CHECK (jsonb_typeof(config_schema) = 'object'),
  deprecated_at timestamptz,
  PRIMARY KEY (key, version)
);
CREATE TABLE display_components (
  key text NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  compatibility jsonb NOT NULL CHECK (jsonb_typeof(compatibility) = 'object'),
  config_schema jsonb NOT NULL CHECK (jsonb_typeof(config_schema) = 'object'),
  deprecated_at timestamptz,
  PRIMARY KEY (key, version)
);
-- 対応する Data Type の版を関係表の FK で固定する。
-- compatibility は媒体・slot 構成、conditions は型ごとの追加条件。
-- 対応関係はコード manifest の同期結果であり、同じ Component 版を上書きしない。
CREATE TABLE input_component_data_types (
  component_key text NOT NULL,
  component_version integer NOT NULL,
  data_type_key text NOT NULL,
  data_type_version integer NOT NULL,
  conditions jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(conditions) = 'object'),
  PRIMARY KEY (component_key,component_version,data_type_key,data_type_version),
  FOREIGN KEY (component_key,component_version) REFERENCES input_components(key,version) ON DELETE RESTRICT,
  FOREIGN KEY (data_type_key,data_type_version) REFERENCES data_types(key,version) ON DELETE RESTRICT
);
CREATE TABLE display_component_data_types (
  component_key text NOT NULL,
  component_version integer NOT NULL,
  slot_key text NOT NULL CHECK (length(btrim(slot_key)) > 0),
  data_type_key text NOT NULL,
  data_type_version integer NOT NULL,
  conditions jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(conditions) = 'object'),
  PRIMARY KEY (component_key,component_version,slot_key,data_type_key,data_type_version),
  FOREIGN KEY (component_key,component_version) REFERENCES display_components(key,version) ON DELETE RESTRICT,
  FOREIGN KEY (data_type_key,data_type_version) REFERENCES data_types(key,version) ON DELETE RESTRICT
);
CREATE TABLE layout_engines (
  key text NOT NULL,
  schema_version integer NOT NULL CHECK (schema_version > 0),
  definition_schema jsonb NOT NULL CHECK (jsonb_typeof(definition_schema) = 'object'),
  deprecated_at timestamptz,
  PRIMARY KEY (key, schema_version)
);

-- Storage は非公開 bucket。パスはサーバー採番。外部 URL や Base64 を保存しない。
CREATE TABLE assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_account_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  bucket text NOT NULL,
  object_key text NOT NULL,
  mime_type text NOT NULL CHECK (mime_type IN ('image/png','image/jpeg','image/webp')),
  byte_size bigint NOT NULL CHECK (byte_size > 0),
  width integer NOT NULL CHECK (width > 0),
  height integer NOT NULL CHECK (height > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','ready','quarantined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bucket, object_key),
  UNIQUE (owner_account_id, id)
);

-- Account は既存 public.users。Profile だけを次期へ移す。課金・認証は変更しない。
CREATE TABLE profiles (
  account_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[A-Za-z0-9_-]{1,64}$'),
  display_name text NOT NULL DEFAULT '',
  bio text NOT NULL DEFAULT '',
  links jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(links) = 'array'),
  avatar_asset_id uuid,
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private','public')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (account_id, avatar_asset_id) REFERENCES assets(owner_account_id, id)
);
CREATE TABLE communities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9_-]{1,64}$'),
  label text NOT NULL CHECK (length(label) > 0),
  description text NOT NULL DEFAULT '',
  appearance jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(appearance) = 'object'),
  sample_asset_id uuid REFERENCES assets(id),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','archived')),
  public_blocked boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Field は意味の識別。移管しても field_id, stable_key は変更しない。
CREATE TABLE fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stable_key text NOT NULL UNIQUE CHECK (stable_key ~ '^[a-z0-9][a-z0-9._-]{0,127}$'),
  ownership text NOT NULL CHECK (ownership IN ('standard','custom')),
  owner_account_id uuid REFERENCES public.users(id) ON DELETE RESTRICT,
  reuse_policy text NOT NULL DEFAULT 'private' CHECK (reuse_policy IN ('private','public')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','retired')),
  current_version_id uuid,
  public_blocked boolean NOT NULL DEFAULT false,
  search_blocked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((ownership = 'standard' AND owner_account_id IS NULL AND reuse_policy = 'public')
      OR (ownership = 'custom' AND owner_account_id IS NOT NULL))
);
CREATE TABLE field_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  field_id uuid NOT NULL REFERENCES fields(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version > 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','retired')),
  data_type_key text NOT NULL,
  data_type_version integer NOT NULL,
  storage_kind text NOT NULL,
  label text NOT NULL CHECK (length(label) > 0),
  description text NOT NULL DEFAULT '',
  canonical_unit text CHECK (canonical_unit IS NULL OR length(btrim(canonical_unit)) > 0),
  sensitivity text NOT NULL DEFAULT 'normal' CHECK (sensitivity IN ('normal','sensitive')),
  search_enabled boolean NOT NULL DEFAULT true,
  -- 同じ Field 内で、単位・型・比較基準が互換な版に同じ ID を付ける。
  -- 新規グループを既定とし、安全性を確認した場合のみ既存グループを採用する。
  search_group_id uuid NOT NULL DEFAULT gen_random_uuid(),
  change_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  UNIQUE (field_id, version),
  UNIQUE (field_id, id),
  UNIQUE (field_id, id, storage_kind),
  FOREIGN KEY (data_type_key, data_type_version, storage_kind)
    REFERENCES data_types(key, version, storage_kind),
  CHECK ((status = 'draft') = (published_at IS NULL))
);
ALTER TABLE fields ADD CONSTRAINT fields_current_version_fk
  FOREIGN KEY (id,current_version_id) REFERENCES field_versions(field_id,id);

-- 選択肢 ID と各版でのラベル・順位を分離。名義尺度の sort_order は表示順のみ。
CREATE TABLE field_options (
  field_id uuid NOT NULL REFERENCES fields(id) ON DELETE RESTRICT,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (field_id,id)
);
CREATE TABLE field_version_options (
  field_version_id uuid NOT NULL,
  field_id uuid NOT NULL,
  option_id uuid NOT NULL,
  label text NOT NULL CHECK (length(label) > 0),
  sort_order integer NOT NULL CHECK (sort_order >= 0),
  ordinal_rank integer CHECK (ordinal_rank >= 0),
  PRIMARY KEY (field_version_id,option_id),
  FOREIGN KEY (field_id,field_version_id) REFERENCES field_versions(field_id,id),
  FOREIGN KEY (field_id,option_id) REFERENCES field_options(field_id,id),
  UNIQUE (field_version_id,sort_order),
  UNIQUE (field_version_id,ordinal_rank)
);

CREATE TABLE community_fields (
  community_id uuid NOT NULL REFERENCES communities(id) ON DELETE RESTRICT,
  field_id uuid NOT NULL REFERENCES fields(id) ON DELETE RESTRICT,
  recommended boolean NOT NULL DEFAULT true,
  filter_enabled boolean NOT NULL DEFAULT false,
  filter_field_version_id uuid,
  recommendation_order integer NOT NULL DEFAULT 0,
  filter_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (community_id,field_id),
  FOREIGN KEY (field_id,filter_field_version_id) REFERENCES field_versions(field_id,id),
  CHECK (NOT filter_enabled OR filter_field_version_id IS NOT NULL)
);

-- 推奨化の提案・明示承認・実行を追跡。既存 Field ID を維持する。
CREATE TABLE field_promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES communities(id),
  field_id uuid NOT NULL REFERENCES fields(id),
  original_owner_account_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  requested_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  requested_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','cancelled','completed')),
  decided_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  decided_at timestamptz,
  completed_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  completed_at timestamptz,
  rationale text NOT NULL DEFAULT '',
  CHECK ((status = 'pending') = (decided_at IS NULL)),
  CHECK ((status = 'completed') = (completed_at IS NOT NULL))
);
CREATE UNIQUE INDEX field_promotions_open_uq ON field_promotions(field_id)
  WHERE status IN ('pending','approved');

CREATE TABLE templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES communities(id) ON DELETE RESTRICT,
  owner_account_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9_-]{1,64}$'),
  name text NOT NULL CHECK (length(name) > 0),
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','archived')),
  public_blocked boolean NOT NULL DEFAULT false,
  current_version_id uuid,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'active' OR current_version_id IS NOT NULL),
  CHECK (status <> 'archived' OR current_version_id IS NULL)
);
CREATE TABLE template_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL REFERENCES templates(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version > 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','retired')),
  layout_engine_key text NOT NULL,
  layout_schema_version integer NOT NULL,
  layout_definition jsonb NOT NULL CHECK (jsonb_typeof(layout_definition) = 'object'),
  theme jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(theme) = 'object'),
  -- 利用者への編集許可。developer schema の安全な部分集合（任意 CSS/JS なし）
  customization_schema jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(customization_schema) = 'object'),
  default_pattern_key text,
  -- 公開時のサンプル、作り方等の非検索メタデータ
  sample_values jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(sample_values) = 'object'),
  presentation_config jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(presentation_config) = 'object'),
  change_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  UNIQUE (template_id,version),
  UNIQUE (template_id,id),
  FOREIGN KEY (layout_engine_key,layout_schema_version) REFERENCES layout_engines(key,schema_version),
  CHECK ((status = 'draft') = (published_at IS NULL))
);
ALTER TABLE templates ADD CONSTRAINT templates_current_version_fk
  FOREIGN KEY (id,current_version_id) REFERENCES template_versions(template_id,id);
CREATE TABLE template_sections (
  template_version_id uuid NOT NULL REFERENCES template_versions(id) ON DELETE CASCADE,
  section_key text NOT NULL,
  label text NOT NULL,
  description text NOT NULL DEFAULT '',
  sort_order integer NOT NULL CHECK (sort_order >= 0),
  PRIMARY KEY (template_version_id,section_key),
  UNIQUE (template_version_id,sort_order)
);
CREATE TABLE template_fields (
  template_version_id uuid NOT NULL REFERENCES template_versions(id) ON DELETE CASCADE,
  field_id uuid NOT NULL,
  field_version_id uuid NOT NULL,
  section_key text NOT NULL,
  sort_order integer NOT NULL CHECK (sort_order >= 0),
  label_override text,
  help_text text,
  required boolean NOT NULL DEFAULT false,
  -- 入力と Web の共通項目構成。カードの表示は display_blocks。
  input_component_key text NOT NULL,
  input_component_version integer NOT NULL,
  input_config jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(input_config) = 'object'),
  web_component_key text NOT NULL,
  web_component_version integer NOT NULL,
  web_config jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(web_config) = 'object'),
  web_visible boolean NOT NULL DEFAULT true,
  search_enabled boolean NOT NULL DEFAULT true,
  public_role text CHECK (public_role IN ('title','avatar','summary')),
  PRIMARY KEY (template_version_id,field_id),
  UNIQUE (template_version_id,field_id,field_version_id),
  UNIQUE (template_version_id,section_key,sort_order),
  UNIQUE (template_version_id,public_role),
  FOREIGN KEY (field_id,field_version_id) REFERENCES field_versions(field_id,id),
  FOREIGN KEY (template_version_id,section_key) REFERENCES template_sections(template_version_id,section_key),
  FOREIGN KEY (input_component_key,input_component_version) REFERENCES input_components(key,version),
  FOREIGN KEY (web_component_key,web_component_version) REFERENCES display_components(key,version)
);
CREATE TABLE display_blocks (
  template_version_id uuid NOT NULL REFERENCES template_versions(id) ON DELETE CASCADE,
  block_key text NOT NULL,
  component_key text NOT NULL,
  component_version integer NOT NULL,
  config jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(config) = 'object'),
  PRIMARY KEY (template_version_id,block_key),
  FOREIGN KEY (component_key,component_version) REFERENCES display_components(key,version)
);
CREATE TABLE display_block_fields (
  template_version_id uuid NOT NULL,
  block_key text NOT NULL,
  slot_key text NOT NULL,
  field_id uuid NOT NULL,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  PRIMARY KEY (template_version_id,block_key,slot_key),
  UNIQUE (template_version_id,block_key,sort_order),
  FOREIGN KEY (template_version_id,block_key) REFERENCES display_blocks(template_version_id,block_key) ON DELETE CASCADE,
  FOREIGN KEY (template_version_id,field_id) REFERENCES template_fields(template_version_id,field_id)
);
-- 独立した Design 商品ではなく Template Version 内の選択肢。
CREATE TABLE template_design_patterns (
  template_version_id uuid NOT NULL REFERENCES template_versions(id) ON DELETE CASCADE,
  pattern_key text NOT NULL,
  label text NOT NULL,
  sort_order integer NOT NULL CHECK (sort_order >= 0),
  theme_overrides jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(theme_overrides) = 'object'),
  block_overrides jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(block_overrides) = 'object'),
  PRIMARY KEY (template_version_id,pattern_key),
  UNIQUE (template_version_id,sort_order)
);
ALTER TABLE template_versions ADD CONSTRAINT template_default_pattern_fk
  FOREIGN KEY (id,default_pattern_key)
  REFERENCES template_design_patterns(template_version_id,pattern_key)
  DEFERRABLE INITIALLY DEFERRED;
-- レイアウト・サンプル・Theme 等の JSON から参照するテンプレート資産を列挙。
CREATE TABLE template_assets (
  template_version_id uuid NOT NULL REFERENCES template_versions(id) ON DELETE CASCADE,
  asset_id uuid NOT NULL REFERENCES assets(id) ON DELETE RESTRICT,
  PRIMARY KEY (template_version_id,asset_id)
);

-- ID は現行 /card/{id} を維持。新規 ID はサーバーが衝突再試行して生成。
CREATE TABLE cards (
  id text PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  account_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  template_version_id uuid NOT NULL REFERENCES template_versions(id) ON DELETE RESTRICT,
  internal_name text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  listed boolean NOT NULL DEFAULT false,
  selected_pattern_key text,
  appearance_overrides jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(appearance_overrides) = 'object'),
  background_asset_id uuid,
  revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  UNIQUE (id,account_id,template_version_id),
  UNIQUE (id,account_id),
  FOREIGN KEY (template_version_id,selected_pattern_key)
    REFERENCES template_design_patterns(template_version_id,pattern_key),
  FOREIGN KEY (account_id,background_asset_id) REFERENCES assets(owner_account_id,id),
  CHECK (NOT listed OR status = 'published'),
  CHECK ((status = 'published') = (published_at IS NOT NULL))
);

-- 値の正本。1 card × field。未回答・回答拒否では値を持たない。
-- 型および版を複合 FK で照合。account_id は所有者 FK・RLS のための制約付き冗長列。
CREATE TABLE card_field_values (
  card_id text NOT NULL,
  account_id uuid NOT NULL,
  template_version_id uuid NOT NULL,
  field_id uuid NOT NULL,
  field_version_id uuid NOT NULL,
  storage_kind text NOT NULL,
  answer_state text NOT NULL DEFAULT 'unanswered'
    CHECK (answer_state IN ('unanswered','declined','answered')),
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private','public')),
  searchable boolean NOT NULL DEFAULT false,
  text_value text,
  number_value numeric,
  boolean_value boolean,
  date_value date,
  choice_option_id uuid,
  asset_id uuid,
  text_values text[],
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (card_id,field_id),
  UNIQUE (card_id,field_id,field_version_id,storage_kind,answer_state),
  UNIQUE (card_id,field_id,account_id,storage_kind,answer_state),
  FOREIGN KEY (card_id,account_id,template_version_id)
    REFERENCES cards(id,account_id,template_version_id) ON DELETE CASCADE,
  FOREIGN KEY (template_version_id,field_id,field_version_id)
    REFERENCES template_fields(template_version_id,field_id,field_version_id),
  FOREIGN KEY (field_id,field_version_id,storage_kind)
    REFERENCES field_versions(field_id,id,storage_kind),
  FOREIGN KEY (field_version_id,choice_option_id)
    REFERENCES field_version_options(field_version_id,option_id),
  FOREIGN KEY (account_id,asset_id) REFERENCES assets(owner_account_id,id),
  CHECK (NOT searchable OR (visibility = 'public' AND answer_state = 'answered')),
  CHECK (
    CASE WHEN answer_state <> 'answered' THEN
      num_nonnulls(text_value,number_value,boolean_value,date_value,choice_option_id,asset_id,text_values) = 0
    WHEN storage_kind IN ('choices','assets') THEN
      num_nonnulls(text_value,number_value,boolean_value,date_value,choice_option_id,asset_id,text_values) = 0
    ELSE
      num_nonnulls(text_value,number_value,boolean_value,date_value,choice_option_id,asset_id,text_values) = 1
      AND CASE storage_kind
        WHEN 'text' THEN text_value IS NOT NULL
        WHEN 'number' THEN number_value IS NOT NULL
        WHEN 'boolean' THEN boolean_value IS NOT NULL
        WHEN 'date' THEN date_value IS NOT NULL
        WHEN 'choice' THEN choice_option_id IS NOT NULL
        WHEN 'asset' THEN asset_id IS NOT NULL
        WHEN 'texts' THEN text_values IS NOT NULL
        ELSE false END
    END
  ),
  CHECK (number_value IS NULL OR number_value NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric)),
  CHECK (text_values IS NULL OR array_position(text_values,NULL) IS NULL)
);
CREATE TABLE card_value_choices (
  card_id text NOT NULL,
  field_id uuid NOT NULL,
  field_version_id uuid NOT NULL,
  option_id uuid NOT NULL,
  storage_kind text NOT NULL DEFAULT 'choices' CHECK (storage_kind = 'choices'),
  answer_state text NOT NULL DEFAULT 'answered' CHECK (answer_state = 'answered'),
  PRIMARY KEY (card_id,field_id,option_id),
  FOREIGN KEY (card_id,field_id,field_version_id,storage_kind,answer_state)
    REFERENCES card_field_values(card_id,field_id,field_version_id,storage_kind,answer_state) ON DELETE CASCADE,
  FOREIGN KEY (field_version_id,option_id) REFERENCES field_version_options(field_version_id,option_id)
);
CREATE TABLE card_value_assets (
  card_id text NOT NULL,
  field_id uuid NOT NULL,
  account_id uuid NOT NULL,
  sort_order integer NOT NULL CHECK (sort_order >= 0),
  asset_id uuid NOT NULL,
  storage_kind text NOT NULL DEFAULT 'assets' CHECK (storage_kind = 'assets'),
  answer_state text NOT NULL DEFAULT 'answered' CHECK (answer_state = 'answered'),
  PRIMARY KEY (card_id,field_id,sort_order),
  FOREIGN KEY (card_id,field_id,account_id,storage_kind,answer_state)
    REFERENCES card_field_values(card_id,field_id,account_id,storage_kind,answer_state) ON DELETE CASCADE,
  FOREIGN KEY (account_id,asset_id) REFERENCES assets(owner_account_id,id)
);
-- インシデント対応用のイベント単位の期限付き状態保全（初期案90日）。
-- 初期の対象は template_upgrade（利用者による明示的な版変更）のみ。
-- 通常編集履歴や利用者向け旧版切り戻し機能ではない。期限切れは認可済みサーバージョブで削除。
CREATE TABLE card_histories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id text NOT NULL,
  account_id uuid NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('template_upgrade')),
  from_template_version_id uuid NOT NULL REFERENCES template_versions(id),
  to_template_version_id uuid NOT NULL REFERENCES template_versions(id),
  prior_revision bigint NOT NULL CHECK (prior_revision > 0),
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '90 days'),
  UNIQUE (card_id,prior_revision),
  UNIQUE (id,account_id),
  FOREIGN KEY (card_id,account_id) REFERENCES cards(id,account_id) ON DELETE CASCADE,
  CHECK (event_type <> 'template_upgrade' OR from_template_version_id <> to_template_version_id),
  CHECK (expires_at > created_at)
);
CREATE TABLE card_history_assets (
  history_id uuid NOT NULL,
  account_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  PRIMARY KEY (history_id,asset_id),
  FOREIGN KEY (history_id,account_id) REFERENCES card_histories(id,account_id) ON DELETE CASCADE,
  FOREIGN KEY (account_id,asset_id) REFERENCES assets(owner_account_id,id)
);
-- 監査対象は管理操作のみ。個人の回答・画像・認証情報は記録しない。
CREATE TABLE management_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_account_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  detail jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(detail) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 初期索引。PK/UNIQUE 由来の索引の重複を避ける。
CREATE INDEX input_component_data_types_type_idx ON input_component_data_types(data_type_key,data_type_version,component_key,component_version);
CREATE INDEX display_component_data_types_type_idx ON display_component_data_types(data_type_key,data_type_version,component_key,component_version,slot_key);
CREATE INDEX account_roles_role_idx ON account_roles(role,account_id);
CREATE INDEX assets_owner_idx ON assets(owner_account_id,created_at);
CREATE INDEX profiles_avatar_idx ON profiles(avatar_asset_id) WHERE avatar_asset_id IS NOT NULL;
CREATE INDEX field_owner_idx ON fields(owner_account_id) WHERE owner_account_id IS NOT NULL;
CREATE INDEX field_versions_group_idx ON field_versions(field_id,search_group_id,status);
CREATE INDEX field_versions_type_idx ON field_versions(data_type_key,data_type_version);
CREATE INDEX field_version_options_option_idx ON field_version_options(field_id,option_id);
CREATE INDEX community_fields_field_idx ON community_fields(field_id,community_id);
CREATE INDEX community_fields_filter_idx ON community_fields(community_id,filter_order) WHERE filter_enabled;
CREATE INDEX field_promotions_community_idx ON field_promotions(community_id,requested_at);
CREATE INDEX templates_community_idx ON templates(community_id,status,sort_order,id);
CREATE INDEX templates_owner_idx ON templates(owner_account_id,status);
CREATE INDEX template_fields_field_idx ON template_fields(field_id,field_version_id,template_version_id);
CREATE INDEX display_block_fields_field_idx ON display_block_fields(template_version_id,field_id);
CREATE INDEX template_assets_asset_idx ON template_assets(asset_id);
CREATE INDEX cards_owner_idx ON cards(account_id,updated_at DESC,id);
CREATE INDEX cards_version_idx ON cards(template_version_id,id);
CREATE INDEX cards_listed_idx ON cards(published_at DESC,id) WHERE status='published' AND listed;
CREATE INDEX cards_listed_version_idx ON cards(template_version_id,published_at DESC,id) WHERE status='published' AND listed;
CREATE INDEX cards_background_idx ON cards(background_asset_id) WHERE background_asset_id IS NOT NULL;
CREATE INDEX values_answer_version_idx ON card_field_values(field_id,field_version_id,card_id);
CREATE INDEX values_number_search_idx ON card_field_values(field_id,field_version_id,number_value,card_id)
  WHERE answer_state='answered' AND visibility='public' AND searchable AND number_value IS NOT NULL;
CREATE INDEX values_choice_search_idx ON card_field_values(field_id,field_version_id,choice_option_id,card_id)
  WHERE answer_state='answered' AND visibility='public' AND searchable AND choice_option_id IS NOT NULL;
CREATE INDEX values_boolean_search_idx ON card_field_values(field_id,field_version_id,boolean_value,card_id)
  WHERE answer_state='answered' AND visibility='public' AND searchable AND boolean_value IS NOT NULL;
CREATE INDEX values_date_search_idx ON card_field_values(field_id,field_version_id,date_value,card_id)
  WHERE answer_state='answered' AND visibility='public' AND searchable AND date_value IS NOT NULL;
CREATE INDEX values_text_search_idx ON card_field_values(field_id,field_version_id,card_id)
  WHERE answer_state='answered' AND visibility='public' AND searchable AND text_value IS NOT NULL;
CREATE INDEX values_texts_search_idx ON card_field_values USING gin(text_values)
  WHERE answer_state='answered' AND visibility='public' AND searchable AND text_values IS NOT NULL;
CREATE INDEX values_asset_idx ON card_field_values(asset_id) WHERE asset_id IS NOT NULL;
CREATE INDEX value_choices_search_idx ON card_value_choices(field_id,field_version_id,option_id,card_id);
CREATE INDEX value_assets_asset_idx ON card_value_assets(asset_id);
CREATE INDEX card_histories_expiry_idx ON card_histories(expires_at,id);
CREATE INDEX card_history_assets_asset_idx ON card_history_assets(asset_id);
CREATE INDEX management_audit_entity_idx ON management_audit(entity_type,entity_id,created_at DESC);

-- 権限：ブラウザから raw table へは所有者の SELECT のみ。書き込み、定義、
-- 公開読み取り・検索は認可済みサーバー専用。service_role は RLS を迂回するため
-- API 内で actor と公開条件を強制する。直接クライアントへ渡さない。
REVOKE ALL ON SCHEMA vaacard_next FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA vaacard_next FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA vaacard_next FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA vaacard_next TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA vaacard_next TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA vaacard_next TO service_role;
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='vaacard_next'
  LOOP
    EXECUTE format('ALTER TABLE vaacard_next.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
GRANT SELECT ON profiles, cards, card_field_values, card_value_choices, card_value_assets,
  assets TO authenticated;
-- 版更新バックアップは通常のクライアントには公開しない。RLS は有効・policy なし。
CREATE POLICY profile_owner_read ON profiles FOR SELECT TO authenticated
  USING (account_id = (SELECT auth.uid()));
CREATE POLICY card_owner_read ON cards FOR SELECT TO authenticated
  USING (account_id = (SELECT auth.uid()));
CREATE POLICY value_owner_read ON card_field_values FOR SELECT TO authenticated
  USING (account_id = (SELECT auth.uid()));
CREATE POLICY choice_owner_read ON card_value_choices FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM card_field_values v WHERE v.card_id=card_value_choices.card_id
    AND v.field_id=card_value_choices.field_id AND v.account_id=(SELECT auth.uid())));
CREATE POLICY value_asset_owner_read ON card_value_assets FOR SELECT TO authenticated
  USING (account_id=(SELECT auth.uid()));
CREATE POLICY asset_owner_read ON assets FOR SELECT TO authenticated
  USING (owner_account_id=(SELECT auth.uid()));

-- 汎用の不変性制約。公開後は定義を編集できない（status の published→retired だけ許容）。
CREATE FUNCTION guard_version_definition() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, vaacard_next AS $$
BEGIN
  IF TG_OP='UPDATE' AND (NEW.id IS DISTINCT FROM OLD.id OR NEW.version IS DISTINCT FROM OLD.version
    OR (to_jsonb(NEW)->TG_ARGV[0]) IS DISTINCT FROM (to_jsonb(OLD)->TG_ARGV[0])) THEN
    RAISE EXCEPTION 'version identity is immutable';
  END IF;
  IF OLD.status <> 'draft' THEN
    IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'published version cannot be deleted'; END IF;
    IF (to_jsonb(NEW)-'status') IS DISTINCT FROM (to_jsonb(OLD)-'status')
      OR NOT (NEW.status=OLD.status OR (OLD.status='published' AND NEW.status='retired'))
    THEN RAISE EXCEPTION 'published version is immutable'; END IF;
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  IF OLD.status='draft' AND NEW.status='retired' THEN RAISE EXCEPTION 'publish before retiring'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER field_versions_immutable BEFORE UPDATE OR DELETE ON field_versions
  FOR EACH ROW EXECUTE FUNCTION guard_version_definition('field_id');
CREATE TRIGGER template_versions_immutable BEFORE UPDATE OR DELETE ON template_versions
  FOR EACH ROW EXECUTE FUNCTION guard_version_definition('template_id');

-- 子行の変更は親 draft のみ。親をロックして publish と競合させない。
CREATE FUNCTION guard_draft_child() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, vaacard_next AS $$
DECLARE parent_id uuid; parent_status text; old_parent_id uuid;
BEGIN
  IF TG_OP <> 'DELETE' THEN parent_id := (to_jsonb(NEW)->>TG_ARGV[1])::uuid; END IF;
  IF TG_OP <> 'INSERT' THEN old_parent_id := (to_jsonb(OLD)->>TG_ARGV[1])::uuid; END IF;
  IF TG_OP='UPDATE' AND parent_id IS DISTINCT FROM old_parent_id
    THEN RAISE EXCEPTION 'move between versions is prohibited'; END IF;
  IF TG_OP='DELETE' THEN parent_id := old_parent_id; END IF;
  EXECUTE format('SELECT status FROM vaacard_next.%I WHERE id=$1 FOR UPDATE',TG_ARGV[0])
    INTO parent_status USING parent_id;
  IF parent_status IS DISTINCT FROM 'draft' THEN
    RAISE EXCEPTION 'definition belongs to a non-draft version (delete children before draft parent)';
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER field_options_draft_only BEFORE INSERT OR UPDATE OR DELETE ON field_version_options
  FOR EACH ROW EXECUTE FUNCTION guard_draft_child('field_versions','field_version_id');
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['template_sections','template_fields','display_blocks',
    'display_block_fields','template_design_patterns','template_assets']
  LOOP
    EXECUTE format('CREATE TRIGGER draft_only BEFORE INSERT OR UPDATE OR DELETE ON vaacard_next.%I
      FOR EACH ROW EXECUTE FUNCTION vaacard_next.guard_draft_child(''template_versions'',''template_version_id'')',t);
  END LOOP;
END $$;

-- current_version_id の参照先が公開済みであることを commit 時に確認する。
-- 親をロックして publish / retire / rollback を直列化することも API の必須条件。
CREATE FUNCTION check_current_picker() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, vaacard_next AS $$
DECLARE parent_id uuid; p_status text; cur uuid; v_status text;
BEGIN
  IF TG_ARGV[2] = 'parent' THEN parent_id := NEW.id;
  ELSE parent_id := (to_jsonb(NEW)->>TG_ARGV[3])::uuid; END IF;
  EXECUTE format('SELECT status,current_version_id FROM vaacard_next.%I WHERE id=$1',TG_ARGV[0])
    INTO p_status,cur USING parent_id;
  IF cur IS NOT NULL THEN
    EXECUTE format('SELECT status FROM vaacard_next.%I WHERE id=$1',TG_ARGV[1])
      INTO v_status USING cur;
    IF v_status IS DISTINCT FROM 'published' THEN RAISE EXCEPTION 'current version must be published'; END IF;
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER fields_pointer_check AFTER INSERT OR UPDATE ON fields
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
  EXECUTE FUNCTION check_current_picker('fields','field_versions','parent','field_id');
CREATE CONSTRAINT TRIGGER field_version_pointer_check AFTER INSERT OR UPDATE ON field_versions
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
  EXECUTE FUNCTION check_current_picker('fields','field_versions','child','field_id');
CREATE CONSTRAINT TRIGGER templates_pointer_check AFTER INSERT OR UPDATE ON templates
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
  EXECUTE FUNCTION check_current_picker('templates','template_versions','parent','template_id');
CREATE CONSTRAINT TRIGGER template_version_pointer_check AFTER INSERT OR UPDATE ON template_versions
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
  EXECUTE FUNCTION check_current_picker('templates','template_versions','child','template_id');

CREATE FUNCTION guard_field_identity() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, vaacard_next AS $$
BEGIN
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Field identity cannot be deleted or reused'; END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.stable_key IS DISTINCT FROM OLD.stable_key
    THEN RAISE EXCEPTION 'Field identity is immutable'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER field_identity_immutable BEFORE UPDATE OR DELETE ON fields
  FOR EACH ROW EXECUTE FUNCTION guard_field_identity();

CREATE FUNCTION guard_template_identity() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, vaacard_next AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN RAISE EXCEPTION 'Template identity is immutable'; END IF;
  IF (NEW.community_id IS DISTINCT FROM OLD.community_id OR NEW.slug IS DISTINCT FROM OLD.slug) AND EXISTS (
    SELECT 1 FROM template_versions WHERE template_id=OLD.id AND published_at IS NOT NULL
  ) THEN RAISE EXCEPTION 'Published Template community and slug are immutable'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER template_identity_immutable BEFORE UPDATE ON templates
  FOR EACH ROW EXECUTE FUNCTION guard_template_identity();

CREATE FUNCTION guard_card_owner() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, vaacard_next AS $$
BEGIN
  IF TG_OP='UPDATE' AND (NEW.id IS DISTINCT FROM OLD.id OR NEW.account_id IS DISTINCT FROM OLD.account_id)
    THEN RAISE EXCEPTION 'Card identity/owner is immutable'; END IF;
  IF NOT EXISTS (SELECT 1 FROM template_versions
    WHERE id=NEW.template_version_id AND published_at IS NOT NULL)
    THEN RAISE EXCEPTION 'Card requires an ever-published version'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER card_owner_immutable BEFORE INSERT OR UPDATE ON cards
  FOR EACH ROW EXECUTE FUNCTION guard_card_owner();

CREATE FUNCTION guard_option_identity() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, vaacard_next AS $$
BEGIN
  RAISE EXCEPTION 'Option identity cannot be updated or deleted';
END $$;
CREATE TRIGGER option_identity_immutable BEFORE UPDATE OR DELETE ON field_options
  FOR EACH ROW EXECUTE FUNCTION guard_option_identity();

-- Developer manifest は API role では変更不可。監査は追加のみ。
REVOKE INSERT, UPDATE, DELETE ON data_types,input_components,display_components,input_component_data_types,display_component_data_types,layout_engines FROM service_role;
REVOKE UPDATE, DELETE ON management_audit FROM service_role;

-- さらに server transaction で必ず実施する検証（DDL の CHECK では表現できない）
-- current pointer の published/active、発行済みフィールドと公開・採用権限、
-- 型固有制約・単位、選択肢 rank / 互換グループ、component manifest と型・slot の対応関係・conditions、layout と資産参照、
-- 許可済み個別デザイン、必須回答、公開/検索安全性。詳細は物理設計書。
-- ロール・manifest/監査の変更は専用管理処理。通常の API は編集権限を持たせない。
COMMIT;
