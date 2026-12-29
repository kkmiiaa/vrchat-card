# RFC: Field 中心のプロフィール・検索・表示アーキテクチャ

- 状態: Draft（基本構想を採用。2026-12-29 合意。物理設計・実装・リリースは個別レビュー対象）
- 基準: develop の現行設計
- 対象: vaacard の次期プロフィール基盤、界隈・項目の管理、テンプレート、検索、段階移行

## 1. 背景と達成したいこと

vaacard は VRChat の自己紹介カードメーカーを起点に、界隈を問わずプロフィールを作成・共有し、共通の情報から人を発見できるサービスを目指す。画像出力は重要な既存価値だが、URL で公開するために画像出力を必須としない。

現在はテンプレートが項目定義、フォーム、表示レイアウト、界隈との関連をまとめて持つ。新しい用途への対応に運営者によるテンプレート制作が必要となり、デザインの違いが取得項目や検索対象の違いにもつながる。

本 RFC は以下を目標とする。

- テンプレートがなくても、推奨フォームからプロフィールを作成・公開・検索できる。
- 運営が標準項目と界隈を管理し、検索対象の密度と意味の一貫性を維持する。
- 同一の入力値を Web、画像などで再利用し、見た目を変えてもデータを失わない。
- 新しい界隈では既存項目を再利用し、不足する項目だけを定義する。
- 既存の匿名・無料の VRChat 画像メーカーを変更・廃止せず、段階的に検証する。

非目標: 課金変更、特定フレームワークへの移行の即決、全テンプレートの移植、既存 DB や本番の変更、管理画面の一般公開。

## 2. 現行設計と課題

参照: [components.md](./components.md)、[spec.md](./spec.md)、[template-versioning.md](./template-versioning.md)、[ComponentDef](../src/blocks/types.ts)、[テンプレート生成](../src/lib/buildCardTemplate.tsx)、[探索 API](../src/app/api/cards/explore/route.ts)。

```mermaid
flowchart TD
  C["ComponentDef: 型・入力・描画"] --> B["Block: dataKey・意味・設定"]
  B --> T["Template: block pool・フォーム・レイアウト"]
  T --> P["Card: template_id + card_data"]
  T --> A["community_templates"]
  P --> S["テンプレート依存の探索"]
  A --> S
  P --> R["Web / 画像"]
```

良い点: コンポーネントを再利用できること、Block Pool が Web・画像のレイアウトで共通なこと、JSON のレイアウトと汎用レンダラーの分離。

課題:
- dataKey はテンプレート内のキーであり、共通の意味や型、選択肢を保証しない。
- FormItem と CardItem を ComponentDef にまとめることで、入力方法・保存形式・描画方法の組み合わせに制約が生じる。
- 界隈はカードからテンプレート経由で判定され、固有フィルターも template_id に依存する。
- VRChat Simple と Glass の双方に言語・プレイ環境・マイク ON 率はあるが、活動時間や年齢の有無、フレンド申請の保存構造が異なる。
- テンプレートの更新が既存カードに影響する。既存のバージョニング案（PR #17）と本 RFC の関係はレビューする。

新設計は develop の現行仕様を置換する提案であり、変更済みの仕様として扱わない。

## 3. 基本設計

### 3.1 責務の分離

```mermaid
flowchart TD
  subgraph Engine["開発者管理: 型・入出力"]
    DT["Data Type"]
    IN["Input Component"]
    RE["Renderer"]
  end
  subgraph Catalog["運営管理: 意味・標準化"]
    F["Field"]
    CO["Community"]
    CF["Community Field"]
  end
  subgraph Content["ユーザー管理: 値・所属"]
    P["Profile"]
    V["Profile Field Value"]
    PC["Profile Community"]
  end
  subgraph Display["表示構成"]
    T["Template / Version（任意）"]
    PR["Presentation"]
    BL["Presentation Block"]
  end
  DT --> F
  DT --> IN
  DT --> RE
  F -. 推奨入力 .-> IN
  CO --> CF
  F --> CF
  CF --> FM["推奨フォーム自動生成"]
  IN --> FM
  FM --> V
  P --> V
  F --> V
  P --> PC
  CO --> PC
  V --> SE["公開許可済みデータの検索"]
  PC --> SE
  P --> PR
  T -. 初期構成 .-> PR
  PR --> BL
  F --> BL
  RE --> BL
  V --> BL
  BL --> WEB["Web 表示"]
  BL --> IMG["画像出力"]
```

矢印は責務・参照関係を表す。物理テーブルや API の構成を確定する図ではない。

| 概念 | 責務 | 管理者 |
| --- | --- | --- |
| Data Type | 値の形、正規化、型検証、比較可能な演算 | 開発者 |
| Input Component | 型に対応する入力・編集 UI | 開発者 |
| Renderer | 型に対応する表示 UI（対象媒体・表示能力を宣言） | 開発者 |
| Field | 一意の意味、標準ラベル、型、単位、選択肢、制約、推奨入力 UI | 運営 |
| Community | 界隈の識別と分類 | 運営 |
| Community Field | 界隈における推奨入力、フォーム順、検索条件の提示 | 運営 |
| Profile | アカウントが所有する活動名義・用途別プロフィール | ユーザー |
| Profile Field Value | ある Profile におけるある Field の値と公開方針 | ユーザー |
| Presentation | Profile の表示文脈、テーマ、配置、公開状態 | ユーザー |
| Template | 表示構成の再利用可能なプリセット | 運営・将来のユーザー |

Input と Renderer は型適合性を宣言し、Field の意味に依存しない汎用実装を優先する。表示上のラベルを変更しても Field の意味・検索キーは変わらない。背景や装飾はデータ項目を必要としない。

### 3.2 例: マイク ON 率

| 層 | 定義例 |
| --- | --- |
| Data Type | number |
| Field | vrchat.mic_on_rate（安定した識別キー）、ラベル: マイク ON 率、範囲: 0..100、単位: % |
| Input | slider / number-input |
| Profile Field Value | 80 |
| Renderer | circle-gauge / horizontal-gauge / numeric-text |
| Community Field | VRChat: 推奨入力、数値範囲フィルター |
| Template | VRChat 自己紹介: 円形ゲージで配置 |

値の 0 は有効な回答であり、未入力とは区別する。表示用設定は正規化値を書き換えない。フォームの初期値を提示する場合も、回答として確定する前には検索対象にしない。

## 4. 論理モデル

```mermaid
erDiagram
  ACCOUNT ||--o{ PROFILE : owns
  DATA_TYPE ||--o{ FIELD : types
  FIELD ||--o{ FIELD_VERSION : versions
  DATA_TYPE ||--o{ INPUT_COMPONENT : supports
  DATA_TYPE ||--o{ RENDERER : supports
  COMMUNITY ||--o{ COMMUNITY_FIELD : recommends
  FIELD ||--o{ COMMUNITY_FIELD : references
  PROFILE ||--o{ PROFILE_COMMUNITY : joins
  COMMUNITY ||--o{ PROFILE_COMMUNITY : contains
  PROFILE ||--o{ PROFILE_FIELD_VALUE : has
  FIELD_VERSION ||--o{ PROFILE_FIELD_VALUE : validates
  PROFILE ||--o{ PRESENTATION : displays
  TEMPLATE ||--o{ TEMPLATE_VERSION : versions
  TEMPLATE_VERSION |o--o{ PRESENTATION : initializes
  TEMPLATE_VERSION ||--o{ TEMPLATE_BLOCK : contains
  FIELD |o--o{ TEMPLATE_BLOCK : references
  RENDERER ||--o{ TEMPLATE_BLOCK : renders
  PRESENTATION ||--o{ PRESENTATION_BLOCK : contains
  FIELD |o--o{ PRESENTATION_BLOCK : references
  RENDERER ||--o{ PRESENTATION_BLOCK : renders
  COMMUNITY ||--o{ COMMUNITY_TEMPLATE : recommends
  TEMPLATE ||--o{ COMMUNITY_TEMPLATE : references
```

Data Type / Input Component / Renderer はコードのレジストリでもよい。上図は関係の識別のための論理モデルであり、すべてを DB テーブルにする意図はない。複数型に対応するコンポーネントは型対応表で表現する（図の型との関係は簡略化）。

| 論理エンティティ | 主な属性・制約 |
| --- | --- |
| Account | id。認証・アカウント情報。既存 users との対応は移行時に整理 |
| Profile | id, account_id, slug, status, visibility。1 アカウントに複数許容 |
| Field | field_id, stable_key（unique）, lifecycle, scope。ID は永久に再利用しない |
| Field Version | field_id, version, data_type, label/i18n, description, unit, constraints, option_definitions, default_input, search_policy |
| Community | id, slug（unique）, label, lifecycle |
| Community Field | community_id, field_id（複合一意）, recommended, priority, form_section, filter_order。Field の意味は上書きしない |
| Profile Community | profile_id, community_id（複合一意）, visibility。公開所属だけを探索で利用 |
| Profile Field Value | profile_id, field_id（複合一意）, field_version, canonical_value, visibility, updated_at。多値は型として表現 |
| Template / Version | template_id, owner, status, version, layout, theme, target_medium。公開版は不変 |
| Template Block | template_version_id, field_id（装飾なら null）, renderer_key, presentation_options, placement |
| Community Template | community_id, template_id（複合一意）。おすすめの関係のみ |
| Presentation | id, profile_id, optional_source_template_version_id, medium, theme, layout, visibility, slug |
| Presentation Block | presentation_id, field_id（装飾なら null）, renderer_key, presentation_options, placement |

Field Version と value の参照は同じ field_id に属することを保証する。テンプレートの採用は表示構成のコピーまたは固定バージョン参照とし、利用者の値を所有・複製しない。公開 URL の表示構成を変更する際は互換性を維持する。

### 4.1 Profile の境界

アカウントと Profile は別物。Profile は同じ活動名義・文脈で検索可能な情報の単位とする。一つの Profile は複数の界隈に所属し得る。一人が複数の Profile を持ってもよい。

共通 Field は同じ Profile 内で一度だけ入力する。別 Profile 間の値の引き継ぎはユーザーによる明示的コピーを候補とし、自動で結び付けたり非公開の別名義を公開したりしない。

同じ Profile の複数 Presentation は値を共有する。ただし、公開範囲は別に管理する。人物以外（アバターレシピ、作品等）のデータは別リソースとする方向で検討し、人物項目への無理な統合を避ける。

## 5. 界隈と Field の設計・統制

Field はテンプレートや界隈に所有させない。界隈と Field は多対多であり、界隈側の設定は入力グループ・推奨度・検索での提示に限定する。

| 項目（例） | VRChat | TRPG | VTuber |
| --- | --- | --- | --- |
| 表示名 | 推奨 | 推奨 | 推奨 |
| 使用言語 | 推奨 | 推奨 | 推奨 |
| 活動時間 | 推奨 | 推奨 | 推奨 |
| Discord | 任意 | 任意 | 任意 |
| マイク ON 率 | 推奨 | — | — |
| Trust Rank | 任意 | — | — |
| TRPG システム | — | 推奨 | — |

これは設計を説明する仮の設定であり、確定データカタログではない。

標準 Field の登録・変更・廃止、界隈の登録、Community Field の紐付けは運営が承認する。ユーザー独自項目は将来の拡張候補とし、共通検索には自動投入しない。項目提案は既存項目との意味の重複、単位・選択肢、利用需要、機微情報を確認して採否を決める。

- ラベルの翻訳・表現変更だけなら同一 Field を維持する。
- 選択肢は表示ラベルと安定 ID を分ける。
- 意味が異なる項目は同じデータ型でも別 Field とする。
- 非互換な意味・単位・選択肢・データ型の変更は新 Field または明示的なバージョン移行とする。互換性が未証明の値を同一検索に混在させない。
- 廃止した定義は従来の参照を維持し、既存 ID を別用途に流用しない。
- プロフィールの界隈所属をテンプレート選択やラベル文字列から自動推定しない。

## 6. 入力と表示

### 6.1 作成導線

1. 界隈を選ぶ、または共通プロフィールから開始。
2. 運営定義の推奨項目をフォームに提示。回答は任意で、未回答・非公開を区別する。
3. 値を保存してプレビューを自動生成。
4. 公開を明示的に選択すれば、画像生成なしでも安定した URL で共有できる。
5. 任意でテンプレート、デザイン、表示項目を変える。画像出力も選択可能。

界隈を選び直しても入力済みデータを自動削除しない。テンプレートから作る既存型の導線も将来残せるが、テンプレートは Field の意味を定義しない。入力不足がある場合は対応する標準項目を提案する。

### 6.2 自動レイアウトとテンプレート

Web はレスポンシブな縦流動レイアウトを既定とし、空項目を除き、プロフィール画像・名前・任意セクションなどの共通配置規則で表示する。表示順やテーマはデータとは独立する。

画像は固定サイズで可読性・項目数・文字あふれに制約がある。汎用レイアウトの実現性を先に検証し、収まらない場合は項目の選択・サイズ変更を案内する。無音の切り捨てや項目の勝手な短縮をしない。複雑な独自デザインには任意テンプレートを残す。

ユーザー制作テンプレートは将来の候補。標準 Field の参照と許可済み Renderer・レイアウト設定から成る宣言的データとし、独自 JavaScript や任意 HTML を実行させない。公開・審査・通報・著作権・運用負荷は別レビューとする。

## 7. 検索仕様とデータ品質

検索の母集団はテンプレートではなく公開許可済み Profile。界隈指定では公開された所属との一致で絞る。Field の型に応じて一致、範囲、複数選択の一致などを提供し、検索条件の意味を明確にする。

例: VRChat 所属 AND 使用言語に日本語を含む AND マイク ON 率 >= 80。Simple と Glass の表示差は検索条件に無関係。同じ Profile 内の値で条件を満たすことを要求し、アカウントの別 Profile を跨いで AND 条件を組み立てない。

入力していない人が条件を満たさない問題は型の統一だけでは解消しない。推奨フォームの提示・後日の補足・入力負荷の制御で回答率を測定し改善する。

| 指標 | 定義 |
| --- | --- |
| 項目入力率 | 有効な回答のある Profile 数 / 当該界隈の対象 Profile 数 |
| 検索可能率 | 検索公開され、有効な回答のある Profile 数 / 当該界隈の探索対象 Profile 数 |
| 組み合わせカバレッジ | 指定した全 Field が検索可能な Profile 数 / 同じ母集団 |
| ゼロ件率 | 有効な検索のうち結果が 0 件だった割合 |
| 鮮度 | 項目ごとの最終更新時点・経過日数 |
| 発見成果 | 検索後の Profile 閲覧・任意の共有やリンク利用等 |

分母・対象期間・匿名閲覧とログイン後の区別を計測仕様で固定する。検索結果数を水増しするために未回答や非公開の値を補完しない。明示的な「回答しない」、未回答、空配列、0、false を区別し、それぞれの型で意味を決める。

### 7.1 公開・検索・表示の独立

- 入力したこと、Web に表示されること、検索可能であることを別に扱う。
- 未公開の Profile・所属・Field の値は検索、件数、候補、キャッシュ、OGP、画像などから推測できないようにする。
- テンプレートが値を表示するよう指定しても公開権限を超えない。逆に非表示であってもユーザーが検索公開を許可した値は検索対象とできる。
- 機微情報は公開・検索を既定で許可しない。安全上の扱いを項目ごとに審査する。
- 公開停止・削除・設定変更時に検索インデックスや媒体の再生成/失効を保証する。第三者が保存した公開画像の回収は保証できないことを明示する。

## 8. 技術選定（未確定）

論理モデルを先に合意し、既存技術を制約としない。現時点では採用済みの Next.js / Supabase (PostgreSQL) / Vercel を用いた比較検証を第一候補とする。変更しないことを決めたわけではない。

| 領域 | 第一候補 | 評価対象・代替 |
| --- | --- | --- |
| Field カタログ・所属・アクセス制御 | リレーショナルモデル | 型安全性、制約、監査、移行・運用性 |
| 値の格納 | 正規化された Profile×Field と型付き値、または JSONB 値の検証 | 型別テーブル、JSONB + 型別索引、書き込み整合性、範囲検索、実行計画 |
| 検索 | PostgreSQL 上の公開検索用データ・インデックス | 必要に応じて独立検索エンジン。同期・公開停止の失効・費用を評価 |
| 入力・表示 | 既存レジストリの再編、宣言的レイアウト | 別フロントエンド/レンダリング技術も候補。モバイル互換、安定性、開発工数 |
| 画像出力 | 現行方式との比較を含むクライアント生成 | SVG/Canvas/ヘッドレス生成等。日本語フォント、画像品質、CORS、プライバシー、費用 |
| 配信 | Web と画像公開の分離 | ホスティング、キャッシュ失効、Storage 認可、月額負荷 |

データの論理構造を JSONB や EAV など特定方式に固定しない。論理モデルの整合性・公開制御を保った候補を、実測で決める。検索のスケール検証は合成データで 1万 / 10万 / 100万 Profile を候補に、1/3/5 項目の条件、一覧ページング、更新と失効、インデックス容量、p50/p95、費用を比較する（目標規模の仮定であり、実利用数ではない）。検索投影を採用しても認可の正本は公開済みの元データとし、古い投影による漏えいを許容しない。

大幅な技術変更は検証結果（既存構成の問題、代替の優位性、移行・運用コスト）を ADR で説明し、合意後に実装する。

## 9. 段階移行の方針

現行 develop を一括置換しない。既存のコンポーネントとレイアウトは活用可否を個別評価する。

| 現行要素 | 移行先 |
| --- | --- |
| ComponentDef | Data Type / Input / Renderer に責務分割 |
| Block Pool の dataKey と blockConfig | Field とテンプレート内表現設定に分割 |
| templates.form_sections | Community Field / 共通フォーム規則 |
| card_layout / web_layout | Template Version / Presentation Layout |
| cards.card_data | Profile Field Value（互換性を確認できた値のみ） |
| cards.template_id | 表示構成の由来・互換参照 |
| community_templates | 明示的な Profile Community、推奨用 Community Template |
| テンプレート固有探索 | 公開許可済み Profile × Field の検索 |

- 既存カードに複数の意味の同じ dataKey がある可能性を前提に、template_id / 旧 dataKey / 旧型・選択肢をキーに明示的な移行マッピングを作る。単純なキー一致のみで統合しない。
- Simple と Glass の共通項目を比較し、フレンド申請等の異なる型は変換可能な範囲を検証する。曖昧な値は未移行として保全し、推測で変換しない。
- 既存 user/profile/card の個人名義、公開範囲、URL を維持する。公開データだからといって新しい検索面への公開を自動許可しない。
- 新規プロフィール基盤は実験導線で検証し、既存匿名メーカーの localStorage、画像保存、SNS 共有、登録不要の価値を守る。
- 移行は隔離環境の匿名化/合成データで検証し、変更前後の件数・値・表示・認可を照合する。旧読み取り経路と巻き戻し手順を確保してから本番を検討する。
- PR #20 の未完了のセキュリティ対策は別途継続する。本 RFC によって安全性検証や移行検証を省略しない。

## 10. 検証計画

| 検証 | 合格条件 |
| --- | --- |
| テンプレートなし作成 | VRChat を選び、推奨フォームから値を入力できる |
| Web 公開 | 画像未生成でも公開 URL で閲覧でき、非公開では閲覧できない |
| 表現の変更 | 同じ値から複数 Renderer を切り替え、保存値・検索結果が変わらない |
| 界隈追加 | 既存 Field を組み合わせた新界隈で専用テンプレートなしにフォーム・Web 表示が成立 |
| 項目の再利用 | 同じ Profile の複数界隈で共通 Field を二重入力しない |
| 検索密度 | 表現違いの Profile が同じ Field の条件で検索され、未回答・非公開は混入しない |
| 複数 Profile | 別名義の値の混在や意図しない関連公開がない |
| 権限 | 非所有者の変更拒否、定義の運営承認、公開停止後に検索・キャッシュから失効 |
| 互換性 | 旧メーカーの匿名画像作成・ダウンロード・共有、既存 URL と保存値の回帰なし |
| 運用性 | 新界隈の追加に必要な作業時間・追加 Field 数・専用テンプレート数を測定 |

事業上の仮説: ①テンプレート制作工数が減る ②項目のカバレッジが上がる ③URL 公開と共有による新規作成が増える。実利用の作成完了率、共有経由の作成、検索成功、再訪、および運営工数で検証し、成長や収益への効果を事前に断定しない。

## 11. PR でレビューする論点

本 RFC はユーザーとの議論で方向性が合意された部分と、実装判断の候補を区別する。

### 方向性（これまでの合意）

- [x] 実体（値・入力）、意味（Field）、表現を分離する。
- [x] 基礎的な界隈・標準項目は運営が管理する。
- [x] 界隈と項目、テンプレートと項目の関連を明示する。
- [x] 検索性を維持しつつテンプレート制作への依存を下げる。
- [x] 既存の技術選定を前提条件にしない。

### 提案・要レビュー（この PR で合意形成）

- [ ] Field の識別・粒度・バージョン・入力/表示の互換性を確定する。
- [ ] Profile の境界、複数名義・複数界隈、人物以外の資産の扱いを確定する。
- [ ] 界隈の選択、共通フォーム、推奨項目の優先度、入力を促す UX を確定する。
- [ ] 項目単位の公開・検索・表示ポリシーを確定する。
- [ ] 自動レイアウトとテンプレートの責務、既存カード画像の対応範囲を確定する。
- [ ] Field 定義の追加・改訂・廃止・ユーザー提案の運用を確定する。
- [ ] 技術選定を比較検証し ADR を作る（物理スキーマ・検索・描画）。
- [ ] 旧カードのマッピング、段階移行、退避・切り戻しの設計を確認する。
- [ ] 事業指標・データ品質の計測方法とリリース条件を確定する。

この PR は採用した基本構想の設計レビューを継続する場であり、個別の実装・マージ・本番移行・課金変更を包括的に許可するものではない。

## 12. 採用方針と開発・レビューの分担（2026-12-29）

基本構想として Field 中心の設計を採用し、UI 刷新とデータ基盤の設計・レビューを並行して進める。物理データモデル、技術選定、各画面の詳細は未確定であり、後続 PR で検証する。

### 12.1 責任分界

| 領域 | 主担当 | 方針 |
| --- | --- | --- |
| UI / UX、ビジュアルデザイン、画面遷移 | Claude（実装担当） | 現行 UI を踏襲する必要はない。新しい体験を提案し、独立した PR で可視化する |
| データモデル、DB、検索、データ品質 | ChatGPT（設計・レビュー担当） | 実装 PR と実 DB の整合性を確認し、指摘・改善案・検証結果を提示する |
| プロダクト方針、採用・リリース判断 | 運営者 | UI・データ基盤のレビュー結果を踏まえて決定する |

UI 開発は必要に応じてフロントエンド技術も再選定してよい。ただし、見た目に合わせて Field の意味、データ構造、公開範囲、検索条件を暗黙に変更しない。変更が必要な場合は理由、契約差分、影響範囲を PR に記載してレビューする。

### 12.2 UI 刷新の初期スコープ（提案）

- 界隈選択、推奨項目の入力、プレビュー、URL 公開までの導線。
- 共通の自動レイアウトによる Web プロフィール、任意のデザイン変更・画像出力。
- 全体検索・界隈内検索・界隈横断検索の UI。
- 運営者向け Field カタログと Community Field 管理（既存項目の検索、関連付け、フォーム・検索項目のプレビュー）。
- 既存匿名 VRChat メーカーの価値と既存公開 URL を維持する。

初期の UI 検討はモックデータと型付きの境界契約を使い、既存 DB の変更を前提としない。UI のためのモックデータは本番のデータ定義ではない。既存遺産の一括削除、既存導線の差し替え、課金変更は対象外とする。

### 12.3 DB 設計の第一候補（未確定）

Profile × Field を保存単位とする型付き EAV、安定した選択肢 ID の関連テーブル、複雑な構造に限定した JSONB、レイアウト定義の JSONB を比較検証の第一候補とする。検索は PostgreSQL の型別インデックスを初期候補とし、検索投影・独立エンジンの導入は実測後に判断する。

検索範囲は全体・界隈内・界隈横断を想定する。公開許可済みの同一 Profile の値により条件を判定する。テンプレートは検索母集団を決めない。界隈ごとに意味や値が変わる項目は、別 Field とするか Scope を導入するか未決定。初期段階で複雑な上書き機構を先行実装しない。

### 12.4 独立レビューのチェック項目

- [ ] Field の安定 ID、意味、型、制約、選択肢、バージョンの整合性。
- [ ] Profile とアカウント・界隈・値・表示構成の関連、多重度、一意性、参照整合性。
- [ ] 正規化・型検証、0 / false / 未回答 / 非公開の区別、複数選択の保存。
- [ ] 検索の母集団、複数条件の同一 Profile での評価、インデックス・実行計画・負荷と費用。
- [ ] 権限、RLS、公開/検索/表示の分離、公開停止・削除・キャッシュ失効。実データの意図しない公開がないこと。
- [ ] API・型契約、入力検証、UI でのデータ意味の保持、異なる Renderer による再利用。
- [ ] 既存データ・匿名メーカー・URL の互換性、移行前後の照合、切り戻し。
- [ ] 運営負担、項目入力率、検索可能率、組み合わせカバレッジの計測。

レビューは原則として読み取り専用の調査と隔離環境の検証から開始する。DB の変更、マイグレーション適用、本番への反映は別の明示的な承認と検証を必要とする。レビューの合格を実装・リリースの自動承認とはしない。
