# vaacard 次期物理データベース設計

- 日付: 2027-01-02
- 状態: **設計レビュー案。実装・承認・本番移行を意味しない。**
- 対象: Account / Profile、カード、Field、界隈、テンプレート、入力・Web・カードデザイン、版管理、構造化検索、認可、資産および標準化。
- 正本: この文書と [全列・型・制約・索引・RLS の参照 DDL](./physical-schema.sql)。RFC の既合意を具体化し、未決事項についても初期実装で採る案をこの文書で提示する。承認前に変更可能。
- 前提: [RFC](./field-centric-profile-architecture.md)、[バージョン管理](./template-versioning.md)、[現行サービス仕様](./spec.md)、単位の責務を修正する PR #29。
- 対象外: 既存の認証・課金・通知等の再設計、旧メーカーの UX 改変、Design の販売・共有、自由配置 Engine の実装。既存機能を削除する設計ではない。

## 1. テーブルの分け方

管理対象の数ではなく、異なる変更理由・権限・参照整合性・検索要件から分ける。公開済み仕様と利用者の回答は別のライフサイクルを持つ。Layout、Theme、デザインパターン、Section、Display Block は Template Version の内部定義であり、それぞれに独立した公開・版管理・管理画面を導入するわけではない。

既存の `public.users` を Account として継続利用する。認証の正本は `auth.users`。物理 DDL は既存と衝突しないレビュー用スキーマ `vaacard_next` に、以下の 31 テーブルを定義する。実際の migration の namespace・段階移行の名前はリリース計画で決める。SQL は空の検証環境向けであり、実データを書き換える migration として扱ってはならない。

### テーブル構成の簡略図（レビュー用）

既存 Account を含む全 32 表の主要な関係を一図に示す。Community Field と Template Field は Field を中心とした同列の関連。カラム・PK/FK の詳細や補助的な参照線は省略する。Layout・Theme・編集許可は Template Version の JSONB、利用者が選ぶデザインと個別設定は Card に属する。

青: 利用者、黄: 運営（独自 Field は標準化まで作成者）、緑: テンプレート作成者、灰: 開発者、紫: 共通基盤・システム。

```mermaid
flowchart TB
    subgraph Scope["Fieldの利用範囲"]
        direction LR
        CF["Community Field（界隈内検索・推奨）"] --- F["Field（意味の識別）"] --- TF["Template Field（採用・入力・Web表示）"]
    end

    CO["Community"] --- CF
    CO --- T["Template"]
    T --- TV["Template Version（Layout・Theme・編集許可）"]
    TV --- TF

    F --- FV["Field Version（意味の定義・型・単位）"]
    FV --- TF
    F --- FO["Field Option"]
    FO --- FVO["Field Version Option"]
    FV --- FVO
    F --- FP["Field Promotion"]
    CO --- FP

    subgraph Dev["開発者が提供する機能"]
        DT["Data Type"] --- ICM["Input Component Data Type"] --- IC["Input Component"]
        DT --- DCM["Display Component Data Type"] --- DC["Display Component"]
        LE["Layout Engine"]
    end
    DT --- FV
    IC --- TF
    DC --- TF
    LE --- TV

    subgraph Design["テンプレート版の内部構成"]
        TS["Template Section"]
        DB["Display Block"]
        DBF["Display Block Field"]
        DP["Design Pattern"]
        TA["Template Asset"]
    end
    TV --- TS
    TS --- TF
    TV --- DB
    DB --- DBF
    DBF --- TF
    DC --- DB
    TV --- DP
    TV --- TA

    A["Account"] --- P["Profile"]
    A --- R["Account Role"]
    A --- T
    A --- C["Card（公開・個別デザイン）"]
    TV --- C
    DP --- C
    C --- V["Card Field Value（型付き回答）"]
    TF --- V
    V --- VC["Card Value Choice"]
    V --- VA["Card Value Asset"]

    AS["Asset（画像・所有者）"]
    AS --- TA
    AS --- C
    AS --- VA

    C --- U["Card History（期限付き保全）"]
    TV --- U
    U --- UA["Card History Asset（保全画像参照）"]
    UA --- AS
    A --- M["Management Audit"]

    classDef user fill:#DFF0FA,stroke:#87BBD4,color:#174D68
    classDef operator fill:#FFF1D6,stroke:#DBB66E,color:#784B16
    classDef creator fill:#E3F4E8,stroke:#94C9A1,color:#21603B
    classDef developer fill:#F0F1F3,stroke:#B7BDC6,color:#374151
    classDef shared fill:#EEE5FA,stroke:#B9A3D4,color:#604080
    class A,P,C,V,VC,VA,U,UA user
    class CO,CF,F,FV,FO,FVO,FP operator
    class T,TV,TF,TS,DB,DBF,DP,TA creator
    class DT,IC,DC,LE,ICM,DCM developer
    class AS,R,M shared
```

### 統合物理 ER 図（既存 Account + 次期 31 テーブル）

Field を中心に、Community Field（Community × Field）と Template Field（Template Version × Field）を同列の関連として示す。新規項目は Field と Template Field を作成し、界隈検索への昇格時は同じ Field ID を参照する Community Field を追加して filter_enabled を設定する。Template Field・Card の定義や値の置換は不要。標準化に伴う承認・権限移管は従来どおり保全する。

全テーブル、主要列、PK/FK を一図に表示する。users は既存 public.users。制約の詳細、NULL、既定値、全列は参照 DDL が正本。field_id の Template Field への関係線 meaning_via_version は論理上の関係であり、物理 FK は (field_id,field_version_id) → field_versions(field_id,id)。カードや回答の所有者・版の複合 FK、current_version_id と default_pattern_key の逆参照、同じ参照先への複数 FK は一部の線を省略して主要列で示す。

```mermaid
erDiagram
    direction TB

    users ||--o| profiles : has
    users ||--o{ account_roles : holds
    users ||--o{ cards : owns
    users ||--o{ templates : creates
    users o|--o{ fields : owns_custom
    users ||--o{ assets : owns

    communities ||--o{ community_fields : defines
    fields ||--o{ community_fields : referenced
    fields ||..o{ template_fields : meaning_via_version
    template_versions ||--o{ template_fields : adopts
    communities ||--o{ templates : contains
    templates ||--o{ template_versions : versions
    fields ||--o{ field_versions : versions
    field_versions ||--o{ template_fields : pinned
    field_versions o|--o{ community_fields : filter_anchor
    data_types ||--o{ field_versions : type
    input_components ||--o{ input_component_data_types : compatible
    data_types ||--o{ input_component_data_types : type
    display_components ||--o{ display_component_data_types : compatible
    data_types ||--o{ display_component_data_types : type

    fields ||--o{ field_options : owns
    field_options ||--o{ field_version_options : identity
    field_versions ||--o{ field_version_options : options
    fields ||--o{ field_promotions : promotion
    communities ||--o{ field_promotions : target
    users o|--o{ field_promotions : participants

    template_versions ||--o{ template_sections : sections
    template_sections ||--o{ template_fields : groups
    input_components ||--o{ template_fields : input
    display_components ||--o{ template_fields : web
    layout_engines ||--o{ template_versions : layout_schema
    template_versions ||--o{ display_blocks : blocks
    display_components ||--o{ display_blocks : renders
    display_blocks ||--o{ display_block_fields : slots
    template_fields ||--o{ display_block_fields : bound_fields
    template_versions ||--o{ template_design_patterns : presets
    template_design_patterns o|--o{ cards : chosen
    template_versions ||--o{ template_assets : asset_refs

    template_versions ||--o{ cards : pinned
    cards ||--o{ card_field_values : answers
    template_fields ||--o{ card_field_values : constrains
    field_versions ||--o{ card_field_values : validates
    field_version_options o|--o{ card_field_values : single_choice
    card_field_values ||--o{ card_value_choices : multi_choice
    field_version_options ||--o{ card_value_choices : option
    card_field_values ||--o{ card_value_assets : gallery

    assets o|--o{ profiles : avatar
    assets o|--o{ communities : sample
    assets ||--o{ template_assets : file
    assets o|--o{ cards : background
    assets o|--o{ card_field_values : single_image
    assets ||--o{ card_value_assets : gallery_image
    cards ||--o{ card_histories : incident_backup
    template_versions ||--o{ card_histories : from_and_to
    card_histories ||--o{ card_history_assets : retained
    assets ||--o{ card_history_assets : retained_file
    users o|--o{ management_audit : actor

    users {
        uuid id PK
    }
    profiles {
        uuid account_id PK, FK
        text slug UK
        text display_name
        uuid avatar_asset_id FK
        text visibility
    }
    account_roles {
        uuid account_id PK, FK
        text role PK
        uuid granted_by FK
    }
    communities {
        uuid id PK
        text slug UK
        text label
        uuid sample_asset_id FK
        jsonb appearance
    }
    community_fields {
        uuid community_id PK, FK
        uuid field_id PK, FK
        uuid filter_field_version_id FK
        boolean recommended
        boolean filter_enabled
    }
    fields {
        uuid id PK
        text stable_key UK
        text ownership
        uuid owner_account_id FK
        uuid current_version_id FK
        text reuse_policy
    }
    field_versions {
        uuid id PK
        uuid field_id FK
        integer version
        text data_type_key FK
        integer data_type_version FK
        text storage_kind FK
        text label
        text canonical_unit
        uuid search_group_id
    }
    field_options {
        uuid field_id PK, FK
        uuid id PK
    }
    field_version_options {
        uuid field_version_id PK, FK
        uuid option_id PK, FK
        uuid field_id FK
        text label
        integer sort_order
        integer ordinal_rank
    }
    field_promotions {
        uuid id PK
        uuid community_id FK
        uuid field_id FK
        uuid original_owner_account_id FK
        uuid requested_by FK
        uuid decided_by FK
        uuid completed_by FK
        text status
    }
    data_types {
        text key PK
        integer version PK
        text storage_kind
        boolean ordered
        text fixed_unit
        boolean permits_field_unit
        jsonb value_schema
    }
    input_components {
        text key PK
        integer version PK
        jsonb compatibility
        jsonb config_schema
    }
    display_components {
        text key PK
        integer version PK
        jsonb compatibility
        jsonb config_schema
    }
    input_component_data_types {
        text component_key PK, FK
        integer component_version PK, FK
        text data_type_key PK, FK
        integer data_type_version PK, FK
        jsonb conditions
    }
    display_component_data_types {
        text component_key PK, FK
        integer component_version PK, FK
        text slot_key PK
        text data_type_key PK, FK
        integer data_type_version PK, FK
        jsonb conditions
    }
    layout_engines {
        text key PK
        integer schema_version PK
        jsonb definition_schema
    }
    templates {
        uuid id PK
        uuid community_id FK
        uuid owner_account_id FK
        text slug UK
        uuid current_version_id FK
    }
    template_versions {
        uuid id PK
        uuid template_id FK
        integer version
        text layout_engine_key FK
        integer layout_schema_version FK
        jsonb layout_definition
        jsonb theme
        jsonb customization_schema
        text default_pattern_key FK
    }
    template_sections {
        uuid template_version_id PK, FK
        text section_key PK
        text label
        integer sort_order
    }
    template_fields {
        uuid template_version_id PK, FK
        uuid field_id PK, FK
        uuid field_version_id FK
        text section_key FK
        text input_component_key FK
        integer input_component_version FK
        jsonb input_config
        text web_component_key FK
        integer web_component_version FK
        jsonb web_config
    }
    display_blocks {
        uuid template_version_id PK, FK
        text block_key PK
        text component_key FK
        integer component_version FK
        jsonb config
    }
    display_block_fields {
        uuid template_version_id PK, FK
        text block_key PK, FK
        text slot_key PK
        uuid field_id FK
    }
    template_design_patterns {
        uuid template_version_id PK, FK
        text pattern_key PK
        jsonb theme_overrides
        jsonb block_overrides
    }
    template_assets {
        uuid template_version_id PK, FK
        uuid asset_id PK, FK
    }
    cards {
        text id PK
        uuid account_id FK
        uuid template_version_id FK
        text selected_pattern_key FK
        jsonb appearance_overrides
        uuid background_asset_id FK
        text status
        boolean listed
    }
    card_field_values {
        text card_id PK, FK
        uuid field_id PK, FK
        uuid account_id FK
        uuid template_version_id FK
        uuid field_version_id FK
        text storage_kind FK
        text answer_state
        text visibility
        boolean searchable
        text text_value
        numeric number_value
        boolean boolean_value
        date date_value
        uuid choice_option_id FK
        uuid asset_id FK
        text[] text_values
    }
    card_value_choices {
        text card_id PK, FK
        uuid field_id PK, FK
        uuid field_version_id FK
        uuid option_id PK, FK
        text storage_kind FK
        text answer_state FK
    }
    card_value_assets {
        text card_id PK, FK
        uuid field_id PK, FK
        uuid account_id FK
        integer sort_order PK
        uuid asset_id FK
        text storage_kind FK
        text answer_state FK
    }
    assets {
        uuid id PK
        uuid owner_account_id FK
        text bucket
        text object_key
        text mime_type
        text status
    }
    card_histories {
        uuid id PK
        text card_id FK
        uuid account_id FK
        text event_type
        uuid from_template_version_id FK
        uuid to_template_version_id FK
        bigint prior_revision
        jsonb snapshot
        timestamptz expires_at
    }
    card_history_assets {
        uuid history_id PK, FK
        uuid account_id FK
        uuid asset_id PK, FK
    }
    management_audit {
        bigint id PK
        uuid actor_account_id FK
        text action
        text entity_type
        text entity_id
        jsonb detail
    }
```

### 1.1 関係図（アカウント・意味・検索・回答）

```mermaid
erDiagram
  ACCOUNT ||--o| PROFILES : has
  ACCOUNT ||--o{ CARDS : owns
  ACCOUNT ||--o{ TEMPLATES : owns
  ACCOUNT o|--o{ FIELDS : custom_owner
  COMMUNITIES ||--o{ TEMPLATES : contains
  COMMUNITIES ||--o{ COMMUNITY_FIELDS : recommends
  FIELDS ||--o{ COMMUNITY_FIELDS : references
  FIELD_VERSIONS o|--o{ COMMUNITY_FIELDS : filter_anchor
  FIELDS ||--o{ FIELD_VERSIONS : versions
  DATA_TYPES ||--o{ FIELD_VERSIONS : type
  FIELDS ||--o{ FIELD_OPTIONS : owns
  FIELD_VERSIONS ||--o{ FIELD_VERSION_OPTIONS : options
  FIELD_OPTIONS ||--o{ FIELD_VERSION_OPTIONS : identity
  TEMPLATES ||--o{ TEMPLATE_VERSIONS : versions
  TEMPLATE_VERSIONS ||--o{ TEMPLATE_FIELDS : adopts
  FIELD_VERSIONS ||--o{ TEMPLATE_FIELDS : pinned
  TEMPLATE_VERSIONS ||--o{ CARDS : pinned
  CARDS ||--o{ CARD_FIELD_VALUES : owns
  TEMPLATE_FIELDS ||--o{ CARD_FIELD_VALUES : constrains
  FIELD_VERSIONS ||--o{ CARD_FIELD_VALUES : value_type
  FIELD_VERSION_OPTIONS o|--o{ CARD_FIELD_VALUES : single_choice
  CARD_FIELD_VALUES ||--o{ CARD_VALUE_CHOICES : multiple_choices
  FIELD_VERSION_OPTIONS ||--o{ CARD_VALUE_CHOICES : permitted
```

### 1.2 関係図（デザイン・入力・表示）

```mermaid
erDiagram
  TEMPLATES ||--o{ TEMPLATE_VERSIONS : owns
  LAYOUT_ENGINES ||--o{ TEMPLATE_VERSIONS : layout_schema
  TEMPLATE_VERSIONS ||--o{ TEMPLATE_SECTIONS : sections
  TEMPLATE_SECTIONS ||--o{ TEMPLATE_FIELDS : groups
  FIELD_VERSIONS ||--o{ TEMPLATE_FIELDS : meaning
  DATA_TYPES ||--o{ INPUT_COMPONENT_DATA_TYPES : type
  INPUT_COMPONENTS ||--o{ INPUT_COMPONENT_DATA_TYPES : compatible
  DATA_TYPES ||--o{ DISPLAY_COMPONENT_DATA_TYPES : type
  DISPLAY_COMPONENTS ||--o{ DISPLAY_COMPONENT_DATA_TYPES : compatible
  INPUT_COMPONENTS ||--o{ TEMPLATE_FIELDS : input
  DISPLAY_COMPONENTS ||--o{ TEMPLATE_FIELDS : web
  TEMPLATE_VERSIONS ||--o{ DISPLAY_BLOCKS : card_display
  DISPLAY_COMPONENTS ||--o{ DISPLAY_BLOCKS : renders
  DISPLAY_BLOCKS ||--o{ DISPLAY_BLOCK_FIELDS : slots
  TEMPLATE_FIELDS ||--o{ DISPLAY_BLOCK_FIELDS : values
  TEMPLATE_VERSIONS ||--o{ TEMPLATE_DESIGN_PATTERNS : presets
  TEMPLATE_VERSIONS ||--o{ CARDS : fixed_version
  TEMPLATE_DESIGN_PATTERNS o|--o{ CARDS : chosen
  TEMPLATE_VERSIONS ||--o{ TEMPLATE_ASSETS : references
  ASSETS ||--o{ TEMPLATE_ASSETS : files
  ASSETS o|--o{ CARDS : own_background
```

### 1.3 関係図（所有権・資産・承認・版更新履歴）

```mermaid
erDiagram
  ACCOUNT ||--o{ ACCOUNT_ROLES : role_holder
  ACCOUNT o|--o{ ACCOUNT_ROLES : granted_by
  ACCOUNT ||--o{ ASSETS : owns
  ACCOUNT o|--o{ MANAGEMENT_AUDIT : actor
  ACCOUNT o|--o{ FIELD_PROMOTIONS : participants
  FIELDS ||--o{ FIELD_PROMOTIONS : approved_transfer
  COMMUNITIES ||--o{ FIELD_PROMOTIONS : target
  ASSETS o|--o{ PROFILES : avatar
  ASSETS o|--o{ COMMUNITIES : sample
  TEMPLATE_VERSIONS ||--o{ TEMPLATE_ASSETS : references
  ASSETS ||--o{ TEMPLATE_ASSETS : files
  ASSETS o|--o{ CARDS : background
  ASSETS o|--o{ CARD_FIELD_VALUES : single_image
  CARD_FIELD_VALUES ||--o{ CARD_VALUE_ASSETS : gallery
  ASSETS ||--o{ CARD_VALUE_ASSETS : gallery_image
  CARDS ||--o{ CARD_HISTORIES : incident_backup
  TEMPLATE_VERSIONS ||--o{ CARD_HISTORIES : from_and_to
  CARD_HISTORIES ||--o{ CARD_HISTORY_ASSETS : preserved_files
  ASSETS ||--o{ CARD_HISTORY_ASSETS : references
```

3 図は同じテーブルを目的別に表示したもの。ACCOUNT は既存の `public.users`。Profile は論理上 1:1（作成処理で必ず作る）だが、DB の PK が直接保証するのは 0..1。各 version の親テーブルは現在提供する版を current_version_id で指す。Template Version は default_pattern_key で同じ版の既定パターンも参照できる。FIELD_PROMOTIONS の participants は元所有者・依頼者・決定者・実行者の 4 FK、CARD_HISTORIES の from_and_to は別々の 2 FK をまとめた表記。所有者や版の一致を制約する冗長列・複合 FK は重複線を省略している。

管理主体の凡例: Account・Profile・Card・回答は利用者、Community・Community Field・標準 Field は運営、独自 Field は作成者（標準化後に運営）、Template と版内の定義は作成者、Data Type・Input/Display Component・Layout Engine の manifest は開発者。履歴・監査・参照列はシステムが制御する。

`template_versions.theme`、`layout_definition`、`customization_schema` は Version に属する JSONB。Card の `selected_pattern_key` と `appearance_overrides` が利用者の設定。図では属性を省略している。全 FK・多重度の厳密な定義は DDL を参照。

## 2. 全テーブル一覧（責務と管理主体）

略号: U=利用者、O=運営、C=テンプレート作成者、D=開発者、S=システムによる副作用・履歴（利用者が直接編集しない）。同一 Account が U/C/O の複数ロールを持つことは可能。開発者は通常アカウントの DB ロールではなく、コードと migration の管理者。

| テーブル | 管理 | PK | 内容 / 変更単位 |
| --- | --- | --- | --- |
| `public.users`（既存 Account） | U/S | id | auth.users との 1:1、課金など既存情報。変更対象外 |
| `account_roles` | O/S | account_id, role | 運営・作成者の権限。一般利用者ロールは暗黙 |
| `profiles` | U | account_id | 表示名、プロフィール URL、紹介、外部リンク・アバター、公開設定 |
| `assets` | U/C/O/S | id | 所有者、私的 Storage パス、形式・サイズ・状態。値と画像そのものを分離 |
| `communities` | O | id | 界隈の安定 ID、slug、名称、公開・表示順、安全停止 |
| `fields` | O/C | id | 安定した意味 ID、標準・独自、所有者、再利用、現行版、安全停止 |
| `field_versions` | O/C | id | Field の意味・ラベル、Data Type 版、基準単位・互換グループ、公開・検索ポリシー |
| `field_options` | O/C | field_id, id | 選択肢の安定 ID。名称変更で付け替えない |
| `field_version_options` | O/C | field_version_id, option_id | 選択肢の版別ラベル・表示順・意味上の順位 |
| `community_fields` | O | community_id, field_id | 推奨・検索提示・比較する Field Version。テンプレートの許可リストではない |
| `field_promotions` | O/C/S | id | 独自 Field の標準化依頼、承認、完了 |
| `data_types` | D | key, version | 型の版、正規化ストレージ型、固有制約・単位、演算 manifest |
| `input_components` | D | key, version | 入力実装の版、媒体・設定の契約（型対応は関連表） |
| `display_components` | D | key, version | 表現実装の版、媒体・slot・設定の契約（型対応は関連表） |
| `input_component_data_types` | D | component_key, component_version, data_type_key, data_type_version | 入力 Component 版と対応 Data Type 版、型ごとの追加適合条件 |
| `display_component_data_types` | D | component_key, component_version, slot_key, data_type_key, data_type_version | 表示 Component 版の slot と対応 Data Type 版、型ごとの追加適合条件 |
| `layout_engines` | D | key, schema_version | 配置方式の名称・スキーマ版 |
| `templates` | C | id | 所有者、界隈、slug、カタログ名・説明、提供版、安全停止 |
| `template_versions` | C | id | 不変の入力・Web・カード版の定義、テーマ、layout、編集許可 |
| `template_sections` | C | template_version_id, section_key | 入力フォームと Web の共有セクション |
| `template_fields` | C | template_version_id, field_id | 採用する Field Version、セクション、入力/Webコンポーネント・設定 |
| `display_blocks` | C | template_version_id, block_key | カード上の表示ブロックの表現・装飾 |
| `display_block_fields` | C | template_version_id, block_key, slot_key | ブロックが参照する 0..N 個の Template Field |
| `template_design_patterns` | C | template_version_id, pattern_key | 同じ Version 内の選択可能な見た目のプリセット |
| `template_assets` | C/S | template_version_id, asset_id | 版の JSON で参照する画像資産の FK |
| `cards` | U | id | 所有者と固定版、公開、個別デザイン、更新世代 |
| `card_field_values` | U | card_id, field_id | カード単位の型付き正規化値、回答状態、個別公開・検索許可 |
| `card_value_choices` | U/S | card_id, field_id, option_id | 複数選択の要素（ID の集合） |
| `card_value_assets` | U/S | card_id, field_id, sort_order | 複数画像の順序付き参照 |
| `card_histories` | U/S | id | インシデント対応用の操作前状態の期限付き保全（event_type、expires_at） |
| `card_history_assets` | S | history_id, asset_id | Card History が参照する画像の保全 |
| `management_audit` | S | id | 管理・権限変更の追記専用監査。回答値は記録しない |

4 つの開発者レジストリと 2 つの型対応表は、コードで定義した版との FK とデプロイ時整合性を得るために置く。管理画面から作成できるデータではない。JSONB にコンポーネントの実行コードを保存しない。親子テーブルの子行は親の版・オーナーの権限に従う。テーマのみの独立テーブル、layout の独立版、グローバル検索 Field、独立した Presentation、Community と Template の中間テーブルは置かない。

### 2.1 各テーブルを分ける理由と代替案

ここでは、**概念として分離する必要性と、独立した物理テーブルにする必要性を区別する**。「論理上必要」は情報・責務の分離が必要なもの（実装上は異なる保存形式も可能）、「物理設計の選択」は今回の FK・索引・不変性を重視した案、「機能に応じて追加 / 機能依存」は当該機能を初期対象から外すなら延期・省略を検討できるもの。共通基盤は既存の機能が同等の保証を持つなら再利用する。31 表は今回提示する全体像であり、最小リリースに全表が必須という意味ではない。

| テーブル | 分類 | 存在理由 | 省略・統合した場合 / 代替案 |
| --- | --- | --- | --- |
| `public.users（既存）` | 既存利用 | 認証 ID、課金・サービス上のアカウント情報の正本。 | 新設しない。Profile や Card に複製すると所有者・認証の更新先が分散する。 |
| `account_roles` | 権限の正本 | 同一アカウントが利用者・作成者・運営の複数役割を持ち得るため、付与を本人の編集可能なプロフィールから分離する。 | 既存の信頼できる権限管理に統合できるなら別表不要。単一 role 列では兼務・付与履歴の表現が弱い。 |
| `profiles` | 論理上必要 | アカウントごとに共通の表示名・プロフィール URL・紹介を管理する。カード固有の回答とは独立。 | 1:1 なので users に統合可能だが、認証・課金情報と公開プロフィールの責務・認可が混在する。 |
| `communities` | 論理上必要 | 界隈の安定 ID と運営設定を持ち、複数 Template を分類する。 | 名称を各 Template に直書きすると名称変更・界隈横断検索・安全停止の正本が分散する。 |
| `fields` | 論理上必要 | 意味の安定 ID、管理主体、再利用可否を持つ。版が変わっても検索・採用の同一性を保つ。 | Field Version だけでは意味の同一性や権限の正本を版ごとに複製する必要がある。 |
| `field_versions` | 論理上必要 | ある時点の意味・型・基準単位・検索方針を固定し、既存 Template が参照し続ける。 | Field に現行定義しか持たないとラベル・単位・選択肢の変更で旧回答の解釈が変わる。 |
| `field_options` | 物理設計の選択 | 選択肢の ID を Field 内で安定させ、版ごとの名称・順位から分離する。 | 選択肢を各版の JSON や行に直接埋めることも可能だが、選択肢 ID の分離・同一性や参照をアプリで検証する必要がある。 |
| `field_version_options` | 物理設計の選択 | どの版で選択可能か、ラベル・表示順・ordinal の意味上の順位を記録する。 | Field Option だけを更新すると旧版の選択肢集合・順位が変わる。JSON でも版は保存できるが、回答の選択肢への FK を張れない。 |
| `community_fields` | 論理上必要 | Field を複数の界隈で推奨・検索でき、界隈ごとに順序・検索基準版を調整する。Template Field とは独立。 | Field に community_id を持たせると再利用を制限する。Template Field を代用すると界隈で共通検索する定義が各 Template に分散する。 |
| `field_promotions` | 機能に応じて追加 | 元の作成者の承認にもとづく標準化を依頼・承認・完了という状態で管理する。Field ID を変えずに権限を移管。 | 運営が手動で承認確認する運用なら後回し可能。ただし承認済みかの機械判定、二重実行防止・追跡が必要。 |
| `data_types` | 物理設計の選択 | 開発者がコードで定義した型の key/version を DB に登録し、公開版が既知の型を参照することを FK で担保する。型固有の範囲・単位・演算の契約。 | コードレジストリだけでも可能。別表を省くと参照切れ・旧型対応をアプリ・デプロイ検証だけに委ねる。 |
| `input_components` | 物理設計の選択 | 入力 UI の実装・適合条件（型、選択肢数など）の版を固定する。表示用実装とライフサイクルを分離。 | コードレジストリだけでも可能。別表は実装を保存するためでなく版参照の FK のため。 |
| `display_components` | 物理設計の選択 | Web/カードの表現実装と適合条件の版を固定する。入力から独立して変更できる。 | コードレジストリだけでも可能。Input と一表にまとめる場合は種別の誤参照を別制約で防ぐ。 |
| `input_component_data_types` | 採用済みの物理設計 | 入力実装と Data Type の多対多を版付き FK で管理し、テンプレート作成者に適合候補を提示する。 | JSON の型 ID リストでは DB の参照整合性を保証できない。追加条件のみ JSONB とする。 |
| `display_component_data_types` | 採用済みの物理設計 | 表示実装の型対応を slot ごとに版付き FK で管理する。単独・複合表示に対応し、型ごとの選択肢数などを conditions に保持。 | JSON のみでも動作するが、無効な型版参照や重複マッピングを DB で拒否できない。 |
| `layout_engines` | 物理設計の選択 | レイアウト方式とスキーマ版を特定する。flow と将来の canvas を同じ Template 基盤で扱う。 | コードレジストリのみでも可能だが、DB が旧版の未知 Engine/schema 参照を拒否できない。 |
| `templates` | 論理上必要 | テンプレートの所有者・界隈・安定 ID・現在提供する版を管理し、版横断検索・切り戻しを行う。 | Template Version だけだと系列の所有権・界隈・提供版を各レコードで一貫管理しにくい。 |
| `template_versions` | 論理上必要 | 公開時点のフォーム、Web、カードのデザイン仕様を固定し、既存 Card を変えずに新版を提供する。 | Template 一行を上書きするだけでは、既存 Card の再現性や版切り戻しを保証できない。 |
| `template_sections` | 物理設計の選択 | 版内の共有セクションと並びを持つ。入力と Web の section_key が同じ版のセクションを指すことを FK で保証。 | Template Version の JSON 配列でも表現できるが、Template Field のセクション参照・削除をアプリで検証する必要がある。 |
| `template_fields` | 論理上必要 | どの Field Version をそのテンプレート版が採用するか、必須・入力 UI・Web 表示をどうするかを記録。Card の回答可能項目を制約する。 | Field に設定を持たせるとテンプレートごとの構成・表現を分けられない。JSON 採用一覧だと回答の複合 FK が失われる。 |
| `display_blocks` | 物理設計の選択 | カード版の描画単位と表示実装を定義する。単一 Field の重複表示・複合表示・装飾のみの Block を許容。 | Template Field と統合すると一つの回答を複数の表示で再利用しにくい。独立した概念は必要だが、版内 JSON の Block Pool でも保存可能。 |
| `display_block_fields` | 物理設計の選択 | 一つの Block が 0〜N 個の Template Field を slot 単位で参照する。別版・未採用 Field の参照を FK で拒否。 | Block の JSON に field_id を入れることも可能だが、参照整合性と slot の一意性をアプリだけで担保する。 |
| `template_design_patterns` | 物理設計の選択・機能依存 | 同じ版の見た目のプリセットを保存し、Card が選んだキーを FK で固定する。 | パターン自体を提供しないなら不要。提供する場合も Version の JSON に統合可能だが、選択済みキーの参照をアプリで検証する。 |
| `template_assets` | 物理設計の選択 | 版内の Theme/Layout/Block 等の JSON に登場する画像参照を列挙し、公開済み版に必要な画像を削除から守る。 | JSON を毎回解析して参照を確認する方法もあるが、資産削除・GC で参照の見落としを防ぎにくい。 |
| `cards` | 論理上必要 | ユーザーが公開する一枚を識別し、所有者、固定 Template Version、公開状態、個別デザイン、更新世代を管理。 | Profile に回答を合流すると複数カードの独立した値・公開・見た目を失う。 |
| `card_field_values` | 論理上必要 | 各 Card × Field の正規化済み回答を、採用版、回答状態、公開・検索許可とともに保存。型付き列で検索可能にする。 | Card 内の JSON でも保存はできるが、回答と Field Version の FK、同一カード内の型付き条件、行単位の制約・索引が複雑になる。 |
| `card_value_choices` | 物理設計の選択 | 複数選択の各 option_id を個別行にし、重複禁止・採用版の選択肢 FK・逆引き索引を持つ。 | 選択肢 ID 配列でも集合演算は可能だが、各要素への FK がなく不正選択をアプリで検証する必要がある。 |
| `card_value_assets` | 物理設計の選択・機能依存 | 複数画像の順番と各画像の所有権・存在を制約する。 | 複数画像型が不要なら省略可能。配列でも保存できるが個別資産への FK を失う。 |
| `card_histories` | 採用済み | 保全対象イベントの直前の回答・公開設定・見た目を、インシデント対応用に期限付きで保存する。`event_type` で操作を識別し、初期は `template_upgrade` のみ。 | 利用者向けの通常編集履歴や旧版への切り戻し機能ではない。保全なしで上書きすると移行障害時の復旧材料を失う。 |
| `card_history_assets` | 採用済み | Card History の snapshot が参照する画像を FK で保持し、保全期間中の削除を防ぐ。 | JSON のみでは過去画像への FK を張れない。保全レコード削除時に関連行を削除し、他の参照がない場合のみ画像を回収する。 |
| `assets` | 共通基盤・機能依存 | 画像本体を Storage に置き、所有者、path、形式、状態を DB 上の一意な ID で参照する。 | 画像対応自体が不要なら省略可能。Storage path や公開 URL だけを各表に持つと所有権・参照切れ・GC の管理が分散する。 |
| `management_audit` | 共通基盤 | 運営の安全停止・権限変更・標準化等を追跡する。回答内容を保存する履歴とは別。 | 既存監査基盤が同等の追跡・改ざん防止を担保できるなら統合可能。更新時刻だけでは誰が何を操作したか分からない。 |

### 2.2 レビューで判断したい物理分割

- **コードレジストリ 4 表と型対応の関連 2 表**: 画面で登録・変更する要件ではなく、DB の版参照を FK で保証するための案。コードを正本にして DB には key/version の manifest を同期する。コードの manifest を正本とする。DB における型と Component の対応は 2 関連表に正規化し、JSONB は追加条件に限定する（合意済み）。
- **選択肢と版内部の子表**: 同一 Field/Template Version の参照整合性・一意性を DB が守ることと、公開定義を一つの JSONB として扱う実装簡易性の比較。子表を独立した管理対象や版とはしない。
- **ユーザー値**: 型付き回答と Field 参照を中心に、複数選択・複数画像は要素の FK のために子表化する。検索対象と表示設定を一つの JSON にまとめない。
- **機能依存の履歴・承認・プリセット**: UI を実装する順序と物理設計の採否を区別する。初期に提供しない機能については、そのテーブルを migration から延期できる。ただし既存の画像対応や公開版の再現性・資産保全を壊さないことが条件。

## 3. 物理定義の規約

- 全列の型、必須/NULL、デフォルト、PK、FK、UNIQUE、CHECK、索引、RLS、主要トリガーは [physical-schema.sql](./physical-schema.sql) に明記。原則 UUID、既存 URL の Card ID は text のまま。timestamptz は UTC の時点、日付のみの回答は date。数値は numeric（正確な範囲比較、有限値）。文字列・コードの最大長、配列上限、画像サイズは developer manifest/API で制限し、受け入れ側も検証する。
- 版ごとに UUID を持ち、親 ID と版番号も UNIQUE。版番号は親の行ロック下で MAX+1 を採番（連番の欠番は許容）。「現在提供する版」は `current_version_id`。最大番号とは異なる。各 pointer の複合 FK で同一親の版のみ許可し、deferred constraint trigger で published を確認する。
- Answer の `account_id`、`template_version_id`、`field_version_id`、`storage_kind` は複合 FK による制約付き冗長列。独立して編集できず、所有者・採用項目・参照版・値の型を DB で照合する。Field Version の保存型も manifest と FK で照合する。Card に community_id や template_id の独立設定は置かない。
- Profile の account_id は PK で 1:1 の最大一行。アカウント作成・既存ユーザー補完を同一処理で行い、Profile が無い状態を利用者に出さない。完全な最小一行は既存 Account の登録経路との統合テストで担保する。
- 親のライフサイクルは draft/published/retired（版）、draft/active/archived（Template/Community）、active/retired（Field）。公開済み版の内容、子行、参照、選択肢を上書き・削除しない。Template の名称・説明はカタログのメタデータとして変更可能だが、カード表示定義の代用にはしない。既存参照は保全。draft の子行削除は参照順に明示してから親を削除する（不変性トリガーのため親 cascade に任せない）。旧版を参照する資産は GC しない。
- DB 上の CHECK/FK はローカルな形・参照の一致を担保する。複数行を必要とする意味・デザイン・公開検証は §8 の専用サーバートランザクションで必須とし、一般クライアントの直接書き込みを禁止する。全てのドメインルールを SQL CHECK だけで保証したとは扱わない。
- SQL の JSONB は object/array 形状を CHECK。内部スキーマはデプロイ済みの manifest、下記契約と参照整合性検証による。未知キーは拒否。更新時刻は更新処理で now() に変更し、Card の revision も更新する。テーブル追加時の権限は migration で明示的に設定する。

## 4. Data Type・Field・回答

### 4.1 初期型 manifest 案

| Data Type key（version=1） | storage_kind | 固有制約 | 検索演算 |
| --- | --- | --- | --- |
| text / long_text | text | NFC、文字数上限を型ごとに定義 | equals, contains |
| number | number | 有限値、Field 基準単位を許容 | eq, lt, lte, gt, gte, between |
| percentage | number | 0..100、固定単位 % | 同上 |
| boolean | boolean | true/false | equals |
| nominal_single | choice | 選択肢 ID 一つ、順位なし | equals, any_of |
| nominal_multi | choices | 選択肢 ID 集合、順位なし、空集合可 | any_of, all_of, set_equals |
| ordinal_single | choice | 選択肢 ID 一つ、意味上の順位あり | equals, any_of, rank_gte, rank_lte, rank_between |
| date | date | 日付、時刻・タイムゾーンなし | eq, before, after, between |
| url / handle | text | URL は http(s)、handle は未検証の識別文字列 | 原則なし |
| image | asset | 画像資産 ID 一つ | なし |
| image_multi | assets | 画像資産 ID の順序付きリスト | なし |
| tags | texts | 重複なし、自由文字列の集合、空集合可 | any_of, all_of, set_equals |

型には単一/複数・名義/順序・固有値域・演算・基準単位を定義。ordinal_multi は需要と演算を確定するまで未提供（DB の構造は追加可能）。具体的な入力 UI、表現の選択はテンプレート側。manifest の各 version は不変。非互換な実装変更は別 version と旧 decoder/renderer を追加する。既存データからの型マッピングは別途明示する（§10）。

Field Version の canonical_unit は number など許可型でのみ設定可能。例: 身長 cm、体重 kg。percentage の % は data_types.fixed_unit、Field では NULL、0..100 の検証は型で実施。単位を入力ラベルで上書きしない。原則、単位の変換を提供しない。意味自体の変更は別 Field。Field の label / description は意味の説明。テンプレートの label_override は別表現であり、検索識別子を変えない。

### 4.2 選択肢

選択肢 ID は `field_options`（Field 内で安定）、版内のラベル・表示順・順位は `field_version_options`。名義尺度の sort_order は UI の順序だけ、ordinal_rank は NULL。順序尺度は全選択肢に重複のない非負 rank が必要。間隔の等しさは仮定しない。選択肢の意味は ID に固定、別の意味に ID を再利用しない。名称変更は新しい版、廃止は新版から除き、旧版には残す。

入力・表示コンポーネントが特定段階数を要求する場合は 型対応表の `conditions.optionCount` で判定する。たとえば 4 段階の記号表示は ordinal_single に対して min=max=4。3 択の ordinal_single は利用不可。同じ型でも表示可能性は異なる。表現の記号や括りは選択肢の ID・順位を変更しない。

### 4.3 保存・回答状態の具体例

| Field | Data Type | 回答例（説明用） | 保存列 / 子行 |
| --- | --- | --- | --- |
| マイク ON 率 | percentage | 80% | number_value=80 |
| 身長 | number | 174 cm | number_value=174、canonical_unit は Field Version |
| 使用言語 | nominal_multi | 日本語、英語 | card_field_values 1行 + card_value_choices 2行 |
| 交流頻度 | ordinal_single | よく交流する | choice_option_id（rank は版の選択肢表） |
| ボイスチャット | boolean | false | boolean_value=false |
| ギャラリー | image_multi | 画像2枚 | card_field_values 1行 + card_value_assets 2行 |
| 自由タグ | tags | VR、写真 | text_values の正規化済み集合 |

1 Card × 1 Field は 1 行。未入力は行なし、または answer_state=unanswered、明示的な「回答しない」は declined（値なし、両者とも検索対象外）。単一型は answered のとき型に対応する列が一つだけ非 NULL。0 / false は有効。複数選択の answered かつ子行なしは明示的な空集合であり、未回答ではない。空集合は set_equals([]) のみ一致し、any_of([]) / all_of([]) は無効な検索条件として拒否する。required の Field は公開時に answered かつ空でない有効値が必要。入力フォームの初期値を自動で回答として登録しない。未回答化は同トランザクションで子行を先に削除してから親を更新する。

URL・handle は保存前に検証、タグは正規化・重複排除。単一/複数画像の所有者、ready 状態、参照数とサイズを検証する。同じ Field をカードレイアウトで繰り返し使用しても回答を追加しない。

### 4.4 Field Version の比較互換性

検索キーは field_id。保存値の解釈を指定する search_group_id は Field 内の版間の比較契約であり、Field と異なる意味の横断検索を導入しない。初期実装は明示的な無変換比較のみ。

同じグループにできる条件: Data Type key/version、基準単位（固定単位を含む）、正規化・演算が同一で、共有する option_id の意味と ordinal_rank が同じ。順序尺度の新規追加で順位の意味を変えない場合のみ同グループ。rank の差を算術演算しない。公開処理は同じ Field の既公開版と比較して条件を検証する。型や単位の変更、順位の再定義は新グループを発行し、無断比較を禁止。意味が変わるなら新 Field とする。名称修正・名義選択肢追加・旧選択肢の削除は、共有 ID の意味を維持する限り同グループにできる。運営・作成者が JSON を編集して互換性を宣言するのではなく、公開 transaction で検証して割り当てる。converter は初期の設計に含めない。

## 5. 入力・デザイン・利用者設定

### 5.1 3 媒体

| 媒体 | 仕様の出所 | 値の出所 |
| --- | --- | --- |
| 入力フォーム | template_sections、template_fields.input_component / input_config | card_field_values |
| Web 版 | 同じセクション、template_fields.web_component / web_config | 公開 Projection の同じ値 |
| カード版・画像 | display_blocks、display_block_fields、layout_definition | 公開 Projection の同じ値 |

Display Block は一つの Field、複数の Field の slot、または装飾（slot 0 個）を指定する。slot は Template Field の同一版への複合 FK。例えば「交流」に選択肢グリッドを使う場合は各 Field を slot に割り当て、検索はそれぞれの Field 単位。public_role（title/avatar/summary）は Template Field の表現上の役割であり Field に置かない。Web 表示停止と検索許可を混同しない。未公開値が slot に含まれる場合も renderer に値を渡さない。

Component と Data Type の対応関係（2027-01-02 合意）:

- `input_component_data_types` は (component_key, component_version, data_type_key, data_type_version) を PK とし、入力実装版と型版を多対多で関連付ける。入力は単一 Field を扱う。
- `display_component_data_types` は上記に slot_key を加えた複合 PK を持つ。複合表示の slot ごとに対応する型版を登録する。装飾のみの Component は型を参照しないため対応行を必要としない。
- 2 表は開発者がコード manifest から同期する。どちらも両端への FK で未知の Component/Data Type 版、PK で重複を拒否し、型から適合候補を JOIN で取得する。
- Component 本体の compatibility JSON は媒体と slot の構成（必須・最小最大個数等）のみを保持し、Data Type のリストを二重保存しない。対応行の conditions JSONB は選択肢数等、型ごとに異なる追加適合条件専用。slot_key は本体で宣言された slot のキーと照合し、可変長 slot の実際のキーは公開 validator が対応する宣言へ解決する。
- Template Field の入力/Web と Display Block の Component 選択では、採用 Field Version の Data Type key/version について対応行の存在、媒体、slot 構成、conditions を editor・API・publish で同一 validator により検証する。FK は対応表の両端を保証するが、テンプレートの全適合条件まで DB の FK だけで保証するわけではない。
- Component 版の対応関係と条件は公開後固定。変更時は新 Component 版を登録し、過去の公開版から参照される実装・対応表を保全する。通常の API role から DML を不可とする。

4 段階の記号表示の例（各テーブルに保存する内容の概念例。実行コードは保存しない）:

```json
{
  "display_components": {
    "key": "ordinal_marks",
    "version": 1,
    "compatibility": {
      "media": ["web", "card"],
      "slots": [{"key": "value", "required": true}]
    },
    "config_schema": {"type": "object", "additionalProperties": false, "properties": {"surface": {"enum": ["flat", "outline"]}}}
  },
  "display_component_data_types": [
    {"component_key": "ordinal_marks", "component_version": 1, "slot_key": "value", "data_type_key": "ordinal_single", "data_type_version": 1, "conditions": {"optionCount": {"min": 4, "max": 4}}}
  ]
}
```

追加条件は strict schema で検証する。Schema のリモート参照や任意コードは認めない。

### 5.2 レイアウトとテーマ

`template_versions.layout_engine_key`、`layout_schema_version` は開発者提供 Engine の固定版を参照する。配置の JSON は現在の row/col/ref 方式（flow v1）。カードサイズや行/列、gap・サイズ指定、ブロックの配置を含み、Block ID は同じ Version の block_key を参照する。別の方式（canvas v1 等）は Engine 登録・新 Template Version の作成だけで追加できる。Field や回答の移行は不要。ただし既存版の Engine を取り除かない。

`theme` は例えば palette（background/surface/text/subText/accent の厳格な色表現）、font token、radius、spacing、fontScale。初期 Engine の layout_definition は `{ "width": 1200, "height": 800, "root": {"type":"row","children":[{"type":"ref","blockId":"name"}]}}`。カードの寸法上限・ツリー深さ・参照切れ・循環・コンポーネント互換性を publish で検証。鋭意拡張する配置情報を全て固定列にせず JSONB に置く。

### 5.3 利用者が変更するものの保存先

```
Template Version.theme / layout_definition / display_blocks
  -> 選択した Design Pattern（同じ版内の見た目）
  -> Card.appearance_overrides / Card.background_asset_id（許可された個別設定）
```

| 設定 | 定義・編集する主体 | 保存する場所 |
| --- | --- | --- |
| 既定の色、枠、書体、余白 | 作成者 | template_versions.theme |
| 標準、ダーク等のプリセット | 作成者 | template_design_patterns（theme_overrides, block_overrides） |
| 利用者に色・背景等の変更を許可する範囲 | 作成者（開発者が提供する許可リスト内） | template_versions.customization_schema |
| 選んだプリセット | 利用者 | cards.selected_pattern_key（NULL は版の既定） |
| 個別色・グラデーション・許可された書体等 | 利用者 | cards.appearance_overrides |
| 利用者の背景画像 | 利用者 | cards.background_asset_id（自分の ready asset のみ） |

初期案としてパターンは theme と既存 block の視覚設定だけを上書きし、Field/入力/Webセクション・layout Engine/ブロック参照は変えない。利用者はブロック追加削除・Field・配置を変更できない。色指定・グラデーション・フォントは developer token/schema のみ。例えば customization_schema=`{"themePaths":["palette.accent"],"backgroundModes":["color","gradient","image"]}`。空 object は変更不可。backgroundModes に image が無ければ背景 asset を拒否。appearance_overrides=`{"theme":{"palette":{"accent":"#00AADB"}},"background":{"mode":"color","color":"#F3F4F6"}}` のように許可されたキーだけ保存する。JSON に Storage URL、任意 CSS、HTML、JS、外部 URL を保存しない。背景モード image のとき image は FK 列のみ。Template Pattern のキーは版内の FK で固定。パターンの表示上の上書きは Component の許可済み設定に限定し、公開済み版の preset そのものを変更しない。変更しても検索値・公開可否は変わらない。

## 6. 検索の物理設計

### 6.1 範囲と検索条件の提示（旧版を含む案）

- 母集団は cards.status='published' AND listed=true。Card → Template Version → Template → Community で絞る。retired version / archived template は新規作成停止であって、既存の公開カードを一括非公開にしない。運営の安全停止（Template/Community の public_blocked）は公開閲覧・検索の双方に毎回適用する。
- 全体検索: 文字列条件のみ。初期案はカードの公開・検索可能な title/summary の text 値に限定（内部名・アカウント名・非公開 Profile・任意回答を使わない）。タイトル未設定ならテンプレート名称を表示の fallback にできるが、個別カードの検索値にはしない。文字列は NFC、ケース非依存部分一致。日本語のトークナイズは別途必要性を測る。
- 界隈内検索: Community Field の filter_enabled かつ filter_field_version_id を比較基準として提示。現在の運営設定で、版ごとの設定ではない。該当界隈のカードと採用版のみが候補。基準版と同一グループの各旧版から利用可能な選択肢 ID を取得（ラベルは基準版を優先）。基準版を変えても回答は更新しない。
- テンプレート検索: 選択した Template の公開履歴全版（published/retired）から検索可能な採用 Field を取得する。current_version_id の Field を先に表示し、旧版だけにある Field は「旧版の項目」として追加する。比較グループが複数なら現行版のグループを既定に、他を単位・基準版が明示された旧仕様の条件として選択可能にする。同じ Field/互換グループ内の選択肢 ID を版横断で提示する。基準版ラベル > 最新の該当版のラベルの優先順。同一検索条件で異なるグループを混在させない。
- フィルターのキーは field_id + 基準 field_version_id + operator + typed operand。任意 ID/演算は受け付けず、必ず検索範囲で許可された条件をサーバー側で再構成・照合する。型にない演算、旧仕様の混在、検索不可 Field、未知 option_id、不正な数値を拒否。
- 項目・選択肢の定義を表示することと、実際の利用者の回答から候補を生成することは区別する。非公開 Field 定義・非公開回答に由来する候補や件数を外部へ出さない。一覧に使う候補は公開済みテンプレート仕様・公開された検索定義に限定。件数を表示する場合は下記の認可済み母集団だけで算出。

### 6.2 比較と索引

`card_field_values` の直接参照を初期の正本とし、非同期検索インデックスは作らない。各条件の EXISTS が **同じ card_id** に相関していることを保証する。公開・検索許可の AND は親 Card、回答、Template Field、Field Version、Field のライブ安全設定に対して毎回評価する。以下は数値 1 条件の例（bind parameter、実際の API は Field scope/基準版の検証を先に行う）。

```sql
SELECT c.id, c.published_at
FROM vaacard_next.cards c
JOIN vaacard_next.template_versions tv ON tv.id = c.template_version_id
JOIN vaacard_next.templates t ON t.id = tv.template_id
JOIN vaacard_next.communities cm ON cm.id = t.community_id
WHERE c.status = 'published' AND c.listed
  AND NOT t.public_blocked AND NOT cm.public_blocked
  AND t.community_id = :community_id
  AND EXISTS (
    SELECT 1 FROM vaacard_next.card_field_values v
    JOIN vaacard_next.field_versions fver ON fver.id = v.field_version_id
    JOIN vaacard_next.fields f ON f.id = v.field_id
    JOIN vaacard_next.template_fields tf
      ON tf.template_version_id = v.template_version_id AND tf.field_id = v.field_id
    WHERE v.card_id = c.id AND v.field_id = :field_id
      AND fver.search_group_id = :search_group_id
      AND NOT f.public_blocked AND NOT f.search_blocked
      AND tf.search_enabled AND fver.search_enabled
      AND v.answer_state = 'answered' AND v.visibility = 'public' AND v.searchable
      AND v.number_value >= :min_value AND v.number_value <= :max_value
  )
ORDER BY c.published_at DESC, c.id DESC
LIMIT :page_size;
```

複数選択は子表で ANY / ALL / 集合一致を評価し、親の公開条件を省かない。ordinal は該当版の option の rank と基準グループの順位を比較する。未採用・未回答・非公開・非互換は条件指定時のみ不一致。0 / false を SQL の NULL と混同しない。追加条件は EXISTS を AND で組み合わせる。LIKE の % / _ をエスケープし SQL を文字列連結しない。キーセットページング (published_at,id) の DESC、初期 page size 20、上限 50 を提案。ソート・件数・カーソルは同じ公開母集団で評価する。レート制限・既存検索プラン制限を維持する。

DDL の部分索引は公開回答 + 比較値（number/date/boolean/choice）、選択集合の逆引き、Field Version とカードの結合、親カードの公開順、所有者・界隈・採用 Field・資産参照を対象とする。タイトル/summary の ILIKE は初期は候補を絞った行で行う。大規模化で必要なら pg_trgm の GIN、公開テキストの同期投影、検索 read model を追加する。巨大な JSONB 全体の GIN を先に作らない。最適化は匿名化/合成の 1万・10万・100万カード、1/3/5 条件を EXPLAIN (ANALYZE, BUFFERS) で調べ、p95・サイズ・更新コスト・欠落/漏洩を検証して決める。未計測の検索性能は保証しない。

## 7. 権限・利用者分離・データ保護

### 7.1 操作権限

| 操作 | 利用者 | 作成者 | 運営 | 開発者 |
| --- | --- | --- | --- | --- |
| 自分の Profile / Card / Answer / appearance | 自分のみ | 自分のみ | 自分のみ | 同じ |
| Template / その draft 版と内部定義 | 不可 | 自分の Template | 原則編集不可。安全停止・承認 | レジストリのみ |
| 独自 Field / draft 版 | 不可 | 元の所有者のみ | 推奨化承認後の標準 Field のみ | レジストリのみ |
| 標準 Field / Community / Community Field | 不可 | 閲覧・採用のみ | 管理 | レジストリのみ |
| 独自 Field 推奨化 | 不可 | 自分の Field の承認・拒否 | 提案と承認済み実行 | 不可 |
| Data Type / Input / Display / Engine | 不可 | 選択のみ | 選択のみ | コードと migration |
| private 回答の閲覧 | 本人のみ | 他者は不可 | 通常管理画面では不可 | 通常管理画面では不可 |

通常アカウントの役割を重ねても、他ユーザーの回答へのアクセス権は追加しない。作成者は採用しただけの Field を編集できない。role 付与は認可された運営の専用処理のみ（初回運営は deployment 管理者が登録）、ユーザーメタデータを信用しない。operator と template_creator は分離し、運営がテンプレートを作る場合は所有者として同じルールに従う。公開停止は安全上必要な場合、Field/Template/Community の public_blocked を設定する運営専用操作（監査付き）。子孫の Card/回答を編集せず公開 Projection から除外する。

### 7.2 アクセス経路

- DDL は全 31 テーブルで RLS を enable。anon/authenticated の raw table 書き込み権限なし。authenticated には本人の Profile/Card/回答/資産の SELECT のみ。非公開の Card History、定義、管理権限、承認、監査の raw 参照は公開しない。次期スキーマを Data API の公開対象に追加する必要はない。権限・policy は防御層であってサービス API の認可を省略できない。
- 公開カード取得、カタログ・検索、作成者の編集、運営管理はサーバー専用の限定操作。JWT の本人性を検証し、actor_id はサーバーで取得。service_role をブラウザに渡さない。管理者や所有者のガードをすべての入口で実施し、任意 SQL/テーブル操作を受け付けない。service_role は RLS を迂回するため、公開結果の列・行をサーバーに限定する（全行取得後にフロントで隠す方式は禁止）。開発者 manifest の DML は service_role からも revoke。
- 公開経路は共通の projection を利用し、Template/Community の public_blocked でない Card は published なら ID 指定で閲覧、listed=true の場合のみ検索と公開 Profile の一覧に掲載。private Profile は公開カードによって露出しない。URL 限定 Card は Profile 一覧・検索・関連候補に出さない。公開応答に account_id、internal_name、private value、private asset の Storage path、他カードへの非公開の関連を含めない。
- 回答が answered/public かつ Field の public_blocked=false のときのみ媒体に渡す。検索は加えて searchable、Field.search_blocked=false、Field Version/Template Field の search_enabled、scope と互換性。機微情報は既定 private・非検索、公開/検索は許可ポリシーを審査し本人の明示選択が必要。normal の新規回答は UI で公開設定を確認後に public を選べる（DB 既定 private）。検索許可も分けて設定する。現ベータ UI に編集スイッチがない間は安全な固定設定をサーバーで用いる。
- Storage bucket は private。asset の owner 以外には認可済み媒体の参照経由のみで短寿命の URL または認可 proxy を発行。mime・実ファイル・サイズ・向き・EXIF 等の検証と ready 化、公開 SVG/HTML・任意外部 URL の拒否。カードの公開停止、回答の非公開化、安全停止は API・Storage・OGP・画像・キャッシュに共通適用する。即時失効が必須のコンテンツは長命署名 URL を発行しない。公開済み画像の第三者による保存は回収不能。
- 初期は public projection を同期読み取りし、回答や非公開情報を含む共有 CDN キャッシュを避ける。サービスの画像生成キャッシュは card revision と参照ポリシーの現在値を照合、停止時は古い世代を返さない。profile links も安全な URL のみ。監査には回答値・秘密・画像を記録しない。外部ログに user private payload を出さない。

## 8. トランザクションと整合性の責務

すべてサーバーが行い、直接クライアント更新なし。実装はロールチェック→行ロック→正本の検証→書き込み→監査（必要な場合）→commit。衝突を検知して再読込、期待 revision が違えば上書きせず 409 相当で返す。

| 操作 | 必須の検証・更新（DDL 以外も含む） |
| --- | --- |
| Account 登録 | 既存 Auth / Users の登録と Profile 1:1 を整合、slug の重複回避 |
| 独自 Field 作成 | creator 権限・owner を固定。stable_key を発行し再利用しない。Field と draft 版、選択肢を作成 |
| Field 公開 | Field をロック、所有者・型 manifest 版の存在、基準単位許可、型固有の制約、選択肢が必要な型の個数/順位/安定 ID、公開・検索ポリシー・互換グループ（§4.4）を検証。公開時刻を設定し current pointer を更新。同じ版の内容変更不可 |
| Field 廃止・再利用停止 | 新規採用を停止し旧版・回答を保全。所有者の public/reuse 変更で既存参照の利用権を失わせない。標準 Field の安全停止のみライブの public/search guard を変更 |
| Field 推奨化 | operator が提案、当該 Field owner が承認、operator が実行。Field/提案をロックし現在 owner/status と承認者・対象コミュニティを再照合。Field の id を維持し ownership=standard/owner=NULL/reuse_policy=public、Community Field を追加、必要な filter anchor を指定、提案 completed と audit を同一 commit。未承認・拒否・二重実行は拒否 |
| Community Field 更新 | operator、標準 Field・公開済み比較基準・検索可能型のみ、推奨と検索提示を別設定。検索停止は即時。解除はフラグだけで既存版と Field を保全 |
| Template draft 作成・編集 | owner/creator、Community active かつ安全停止でないことを確認。既存 published から clone する場合も新 version ID の子行にコピー。セクション、採用項目、slot、パターン、asset 参照をまとめて保存。採用可能性は canonical Field の管理権/公開再利用、および既存 adoption の継続権に従う |
| Template 公開 | Template をロックし owner、Community、公開済み Field Version、再利用権、既存 immutable adoption、各 component manifest と型対応表（型・媒体・slot・選択肢数）、スキーマ、必須/役割の型、layout ref、theme・preset・編集許可、sample、資産所有/ready と JSON 内参照の完全な列挙を検証。draft→published と pointer 切替を同一 commit。旧 Card 更新なし |
| Rollback / retire | Template をロック。current は同一 Template の published 版のみ。retired は新規利用不可、旧 Card は参照可能。履歴と既存回答を修正しない。提供版の retire と切替/停止は一 transaction。公開済み Template の Community / slug 変更は禁止（別 Template を作る） |
| Card 作成 | actor=account_id、Template active/current version が published、Community 有効、Template/Community が安全停止でないことを確認。ID 採番、current_version_id を固定して draft 作成。ユーザーが古い表示から作成する場合は版相違を知らせ確認する |
| Card 回答更新 | Card をロックし本人/期待 revision を照合。同一版の採用項目のみ。型、単位、選択肢、桁数・サイズ、正規化、回答状態、asset の owner/ready、公開許可を検証。複数値は親・子を原子的に置換。updated_at/revision 更新 |
| Card デザイン更新 | 同上。pattern key が同一版、customization_schema の上書き範囲内、背景資産・値の型・視覚設定を検証。回答のデータ・visibility を変更しない |
| Card 公開 / 停止 | 同上。必要回答と公開ポリシーを検証。draft は listed=false/published_at=NULL、published は時刻を設定し listed を本人の選択に従う。非公開変更時は同期 projection で即時反映、画像/キャッシュ失効を行う |
| Card upgrade | 本人が同じ Template の別の提供可能版へ更新を明示選択。旧・新版の Field ID、型、単位、互換グループ・option の一致を検査（同一グループでも新しい版にない option は引き継がない）。非互換値は推測しない。旧状態・全参照資産を Card History / Card History Asset に期限付きで保存（§8.1）、差分を事前提示して承認。旧回答の子/親を削除→Card.template_version_id 更新→互換回答・新規未回答を保存、appearance/preset の旧キーが不適合なら確認して既定へ。公開範囲は拡大しない。必須を満たさなければ draft に変更。原子的に commit |
| 管理操作 / 削除 | actor と変更理由、対象、日時を management_audit に追記（値を含めない）。Card 削除は回答・Card History を cascade、資産・URL/キャッシュの後処理。アカウント削除は公開を直ちに停止、所有定義を承認済み標準化する/運営管理の保全用アカウントへ明示移管する/未公開 Template を削除する（Field ID と選択肢 ID は退役として保全）、資産の参照を調査してから既存 Account 削除（RESTRICT）。個人値・資産・監査 actor を消去/匿名化する。別人への Card 所有権移転はしない |

公開済み Field/Template Version の子行不変性と親との同一性を SQL trigger で補強する。サービス側の公開 validator と併用し、公開タイミングの子行編集を親 lock で直列化する。初期の DB 参照 DDL は全 transaction API を実装するものではない。各処理に記載した検証を実装した上で権限を付与する。

### 8.1 Card History による期限付き状態保全（2027-01-03 合意）

- 新版を既存 Card に明示適用する機能は対象とする。利用者向けの旧版への切り戻し、通常編集履歴の閲覧・復元は提供しない。旧版の Template Version 定義を維持することと、Card の更新前個人データの保存は別の責務。
- `cards` は現在のカード状態、`card_histories` は保全対象操作の直前の状態、`card_history_assets` はその状態が参照する画像を保持する。`event_type` は保全の契機となった操作を識別する。初期は `template_upgrade`（利用者による明示的な版更新）のみ許可し、通常の回答/デザイン編集・新版公開だけでは記録しない。将来、別の保全対象を追加する場合は、対象イベントの許可値・制約・保持期間・認可をレビューする。新たな履歴テーブルを作る必要はない。
- Card の明示的な版更新が成功するたび、そのトランザクション内で `event_type='template_upgrade'` の Card History を作り、`snapshot` に更新直前の版・型付き回答/子値・公開/検索許可・個別デザイン等を保全する。`from_template_version_id` と `to_template_version_id` は変更前後の版を指す。このイベントでは両者が異なることを DB で保証する。処理途中の失敗は DB transaction 自体を rollback する。
- 保全は期限付きとし、初期の保持期間案は90日。 `card_histories.expires_at`（既定値は作成時 +90日）を保存し索引を張る。運用上の期間変更・例外延長は別途明示レビューする。期限到来後は閲覧/復旧対象外とし、認可済みサーバーの定期ジョブ（初期は日次を想定）が期限切れレコードを削除する。通常のクライアントからは直接参照させない。
- snapshot が参照する本人所有の画像は `card_history_assets` に FK で列挙する。画像を複製せず、バックアップの削除時は関連行を cascade。画像は現行 Card/回答、Profile、Community/Template の資産、他の未削除の保全等、全参照を再照合し、参照がなく削除対象となったものだけ認可済みの GC で回収する。並行参照追加と競合しないよう DB 側でロック・状態を制御し、Storage 削除の失敗は安全に再試行する。
- インシデント時のみ、専用サーバー処理で担当者の権限と対象・理由を確認し、必要な最小限のデータを調査/復旧する。現行 Card revision と公開範囲を検証し、新たな編集を上書き・再公開しない。実行記録は management_audit に残す（回答値・画像は監査ログに含めない）。通常の運営/作成者には私的回答の包括的閲覧権を与えない。具体的な復旧手順・承認フローはインシデント対応実装で確定する。
- Card 削除・アカウント削除は保持期限を待たずに保全データも削除する。DB/Storage の運用バックアップの保存ポリシーは別途整備する。期限切れ削除と資産 GC の成功・滞留数を監視する。

## 9. JSONB とリレーショナル列の境界

| 普通の列・子表に置く | JSONB に置く |
| --- | --- |
| Account/所有者/Field/版/Community・Template の参照、公開性、選択肢の ID・順位、型付き検索値、表示パターンの ID、画像資産の FK、権限 | layout の方式固有 tree、theme、component 固有設定、デザイン override、manifest schema、型対応ごとの追加条件、サンプル、リンクリスト、非公開の Card History snapshot、監査の非機微補助情報 |

JSONB は階層構造や型ごと異なる設定に使う。Card 全体の回答 JSON、Field 選択肢 JSON、Community/Template 検索条件の自由 JSON、ID を埋め込むだけの権限は採用しない。layout JSON の block ref と JSON 内の asset は DB の外形チェックに加え publish validator と `template_assets` の列挙で整合を保証する。このため可変レイアウトと検索性能・参照整合性を両立できる。31 テーブルは 31 個の独立した管理機能を意味しない。

## 10. 現行からの段階移行

参照元: 現行 docs/spec.md の DB スキーマ、supabase/seed.sql の template 定義、src/beta/contracts/index.ts、現行 RFC。現行実 DB の列と全 migration の照合は実装前に read-only schema introspection とコード調査で行う。本設計は現行 DB スキーマを取得したふりをしない。

| 現行 | 次期への対応 |
| --- | --- |
| public.users.id、認証、plan、Stripe、検索カウント | 原則継続。既存 auth/users の登録・課金・探索制限を保持 |
| profiles.user_id / username_slug | next.profiles.account_id PK、slug を既存 URL から維持。重複・欠落の実測 |
| templates.id / label / description | templates の安定 ID と slug へ明示マッピング。旧 ID を URL lookup で保持 |
| community_templates | Template ごと一つの Community を明示決定、未設定・複数を自動選択しない |
| templates.card_layout, block_pool, card_config | template_versions.layout_definition/theme、display_blocks、display_block_fields へ。定義を snapshot |
| templates.web_layout, form_sections | template_sections / template_fields の共通構成 |
| templates.sample_card_data / template_config | sample_values / presentation_config（サンプルは実回答・検索に混入させない） |
| cards.id / user_id / template_id | cards.id を保持、account_id、固定 template_version_id |
| cards.title / visibility / image_url | 内部名/明示的に公開された title の区別、public→published+listed は確認されたもののみ、limited→published+not listed、private→draft。画像は asset 検証後に紐付け、旧画像公開範囲維持 |
| cards.card_data | 各旧テンプレートと旧 dataKey、旧型・選択肢ごとの明示変換表で card_field_values / 子表に分離。異なる意味・構造を強引に統合しない |
| beta 契約の Presentation / Card.communityId / Field.scope・role・defaultInput | 独立 Presentation を削除し Card にデザイン設定。Community を導出、role は Template Field。defaultInput/renderer は開発者の適合カタログと Template Field の選択へ。旧ベータの型は実装済み物理仕様ではない |

旧カードに対応しない値（例: gender の補助表示、language の自由入力、年齢の分岐、旧 mark-grid）の再現可否・変換は個別意味を明文化し、未変換データは旧データを保全して公開・検索拡大しない。旧値を自動推測して埋めない。元データの ID/公開範囲/件数/値/版を照合し、移行先が準備できないものは旧表示経路を維持する。legacy localStorage・匿名画像出力・既存 URL のルーティングは継続。既存の画像出力を必須にせず新カードの Web 公開を可能にする。

移行は (1) データスキーマの読み取り専用確認と field mapping (2) 隔離 schema で新 API / 合成データ検証 (3) shadow 変換と件数・値・権限照合 (4) β 導線 (5) 既存カード移行 (6) 切替・監視・巻き戻しの順。旧テーブルを先に削除しない。移行用マッピング・検証・ジョブのテーブルは一時的なものとして本番 migration 計画で定義する。

## 11. レビュー上の判断と検証

物理設計の初期案として決めた点（まだ運営者の承認を得ていない）:

1. 開発者レジストリを DB manifest とコードの両方に保持し FK で固定。Data Type と Input/Display Component の対応を 2 つの関連表で管理し、追加適合条件のみ JSONB とする点は 2027-01-02 合意済み。プロダクト上の管理機能は追加しない。
2. 選択肢・セクション・Display Block/slot/preset を Version の子表に正規化し、型付き回答のワイドテーブル＋複数値の子表を用いる。
3. 利用者デザインは Card の許可済み override。初期 preset は視覚設定に限定、ユーザーの自由配置なし。
4. 旧版条件提示は全公開履歴から抽出、比較互換 group を明示し非互換単位は別条件。Community Field は比較基準版を運営が選び、推奨と検索を独立。
5. 公開 Template の界隈変更禁止。Card の明示的新版適用と期限付きインシデント保全は 2027-01-03 合意済み（同一 Template 内への更新、Card History の初期イベントは `template_upgrade` のみ、初期保存期間90日案、利用者向け旧版復元なし。§8.1）。
6. Profile 公開・カード列挙・回答公開・検索可否を独立し、公開投影で必要な値のみ返す。検索用キーワードは title/summary に限定。機微情報は private/非検索が既定。
7. 認可済みサーバー経由での書き込み、管理ロールと監査、直接 DB 書き込みを禁止。初期検索は正本を利用し非同期投影を持たない。

実装前後に行う検証:

- DDL を**隔離 PostgreSQL** に適用し、全複合 FK・CHECK・トリガー/RLS と遷移を実行テストする。既存 Supabase schema・PostgreSQL version/extension/roles と照合。
- 所有者以外の SELECT/UPDATE、operator/creator の越権、service role 経由 API の不正 ID、private/limited カード、検索候補・件数・OGP・画像からの漏えいを否定テスト。
- 異なる Template Version の回答、Field Version 不一致、違う Field の option、他者の asset、許可外 appearance、3択に4段階 Component、percentage>100 を拒否。0/false/empty/unanswered/declined を相互に区別。
- 同一 Field の複数採用や他カードとの AND 混入の拒否、旧版を含む選択肢・異単位・rank 変更・退役・公開停止・複数条件・ページングの一致試験。
- 同時 publish/retire/rollback/update、draft 子行変更競合、Card の revision 競合、標準化未承認と競合、upgrade 失敗時の transaction rollback、期限切れバックアップのアクセス拒否と削除、参照中画像の維持と未参照画像の安全な回収、Card/Account 削除時の期限前消去、インシデント復旧時の認可・revision・監査。
- 新 Engine のレイアウト互換性、Web とフォームの同一セクション、パターンと利用者デザイン変更で回答・検索の不変性、旧匿名メーカー・URL・画像の回帰。
- 本設計を起点に migration/API/types を実装し、ユニット・統合・DB テストと SQL ベンチマーク、実装 PR のマージ前にローカル `npx playwright test` を提案する。文書と参照 DDL の作成だけでは SQL 実行・RLS・性能の確認済みとはしない。
