# テンプレート・Field のバージョニングとデザイン定義

> 対象読者: 開発者・テンプレート作成者
> ステータス: 次期設計（2027-01-02 基準単位の責務を追記、未実装）
> [Field 中心の設計 RFC](./field-centric-profile-architecture.md) の詳細。PR #17 の旧案を改訂し、以下を今後の設計の基準とする。物理 DDL と操作のレビュー案は [物理 DB 設計](./physical-database-design.md) と [参照 DDL](./physical-schema.sql)。API 実装・既存データ移行は別途レビューする。

## 1. 背景と達成したいこと

現行の templates は識別・概要と card_layout、web_layout、block_pool、form_sections 等を一行で管理し、cards は template_id と card_data を持つ。テンプレートの更新により既存カードの入力・表示に影響する。

次期設計では、安定した意味とテンプレートの識別、公開時点の仕様、ユーザーの回答を分離する。テンプレートの公開・切り戻しで過去のカードや回答を意図せず変更しない。テンプレートの版をまたいで同じ意味の Field を検索できるようにする。

## 2. 識別と版の分離

単一テーブルに group_id、version、latest を持たせる構成でも履歴を表現できるが、テンプレート単位の界隈所属、管理権限、名称・概要、利用数・検索といったユースケースがあるため、Template と Template Version を別テーブルにする。Field と Field Version も同様に分離する。

```mermaid
erDiagram
    COMMUNITY ||--o{ TEMPLATE : classifies
    TEMPLATE ||--o{ TEMPLATE_VERSION : versions
    TEMPLATE_VERSION ||--o{ TEMPLATE_FIELD : contains
    FIELD ||--o{ FIELD_VERSION : versions
    FIELD_VERSION ||--o{ TEMPLATE_FIELD : referenced_by
    TEMPLATE_VERSION ||--o{ CARD : used_by
    CARD ||--o{ CARD_FIELD_VALUE : owns
    FIELD ||--o{ CARD_FIELD_VALUE : identifies
    COMMUNITY ||--o{ COMMUNITY_FIELD : recommends
    FIELD ||--o{ COMMUNITY_FIELD : referenced_by
```

| 論理エンティティ | 管理する内容 |
| --- | --- |
| Template | ID、名称、説明、owner、community_id（必須・一つ）、状態、current_version_id |
| Template Version | template_id、版番号、公開状態、共有セクション、カード配置・ブロック・Theme・デザインパターン、Layout Engine とスキーマ版、変更説明等 |
| Template Field | template_version_id、field_id、field_version_id、セクション・順序、入力・Web 表示コンポーネントと設定 |
| Field | 安定 ID、標準／独自、管理主体、再利用公開方針、ライフサイクル |
| Field Version | field_id、版番号、Data Type 参照、意味・ラベル・説明・意味固有の基準単位・選択肢と順位 |
| Community Field | community_id、field_id、現在の推奨・検索提示設定、変更履歴 |
| Card | account_id、固定された template_version_id、個別表示・公開設定 |
| Card Field Value | card_id、field_id、Field Version、正規化値、公開・検索方針 |

Template Version の版番号は template_id 内で一意。Field Version の版番号は field_id 内で一意。公開された Template Version / Field Version の定義は原則として不変とし、修正は新しい版を作る。公開／廃止などのライフサイクル状態は仕様本体と区別する。Template Field は Template Version の内部定義で独立した版を持たない。Layout、Theme、Display Block、デザインパターンも同様。Community Field は現在の運営設定であり、各カード用に固定する版ではない。

Card は作成時の Template Version を参照する。Template、Community はそこから導出し、カード自身に別の分類を設定しない。Template Version と Template Field の Field Version を固定して再現性を確保する。Field ID は全版で意味の同一性を識別する。

## 3. 公開・切り戻し・更新

### 3.1 現在提供する版

新規カード作成に提供する版は Template の current_version_id で指定する。最新版（最大の版番号）と現在提供する版は一致するとは限らない。版 3 から版 2 に切り戻しても版 3 は履歴に残る。current_version_id は同一 Template の公開済みかつ新規作成可能な版のみ参照できる。未公開の Template は未設定を許容する。参照整合性と同時更新防止を保証し、公開・ポインタ更新は原子的に行う。具体的な制約・API は物理設計で決める。

| 操作 | 対象 | 既存カードへの影響 |
| --- | --- | --- |
| Draft | 新しい未公開版を作成・編集し検証 | なし |
| Publish | 新版を公開し current_version_id を更新 | なし |
| Deprecate | 新規作成停止。参照中の定義・既存回答を保持 | 既存カードは原則閲覧・編集を継続。提供版を廃止する場合は有効な版に切替、または新規作成停止 |
| Rollback | 提供版を過去の有効な公開版へ切り替え | なし。すでに新版を使うカードは新版のまま |
| Card Upgrade | 対象カードを提供可能な新版へ明示的に更新（採用） | 対象カードのみ。互換性の確認・値の引き継ぎ・公開範囲の確認が必要 |

旧版の Card / Template Field / Field Version 参照を壊す削除・ID 再利用を行わない。描画互換性を維持し、過去の版を使うカードも引き続き利用可能にする。ただし認可・機微情報・セキュリティ対策まで過去版に固定しない。重大な不具合・廃止に関する対応は個別レビューする。

### 3.2 Field Version の変更

| 変更 | 判断 |
| --- | --- |
| 意味を変えないラベル・説明の修正 | 互換な版更新 |
| 名義尺度の選択肢追加 | 既存 ID と意味が不変なら互換な版更新 |
| 選択肢の廃止 | 既存値・ID を保全し、互換性を審査 |
| 順序尺度の順位変更 | 比較結果への影響を審査 |
| 基準単位の変更（例: cm → m） | Field Version の変更。意味・数値換算・検索互換性を審査し、換算規則がない値は横断比較しない |
| Data Type の変更 | 原則別 Field、または明示的な移行を審査 |
| 意味自体の変更 | 別 Field とする |

選択肢の安定 ID・意味上の順位と、意味固有の基準単位（number の身長 cm、体重 kg 等）は Field Version の責務。型の固有制約・単位（percentage の %）・正規化・比較演算は Data Type の責務。型固有単位の上書きは認めず、Template Field・Display Block は参照する基準単位を独自に変更しない。単位自体の変換は初期実装の前提としない。Data Type・Input / Display Component は開発者のレジストリで管理し、非互換な仕様変更では旧版の検証・表示互換性を維持する。具体的なコンポーネント仕様版の識別方法は後続レビューとする。

新しい Field Version を公開しても、既存 Template Version の固定参照を暗黙に変更しない。新版をフォームに採用する場合は新 Template Version を作成する。検索条件は Field ID を使い、Field Version 間で意味・基準単位・選択肢・型・比較が互換と確認できる回答のみを比較する。基準単位を変更しても固定版の既存回答は改変せず、明示的な換算・互換性規則なしに生の数値を比較しない。検索 UI が参照する Field Version と互換性判定・変換の詳細は別途設計する。

### 3.3 破壊的変更とカード移行

公開済みカードは固定版を使うため、非互換な新版の公開だけで、既存カード全件のマイグレーションを実施する必要はない。影響が生じるのはカードが新版へ更新するときである。

Field ID / Field Version、採用項目・基準単位・選択肢・入力検証・公開範囲、Layout / Block / コンポーネント互換性を検証する。互換な Field の回答の引き継ぎ、新規項目の未回答、廃止された回答の保全・非公開化、明示的な移行や不可能な場合の拒否を区別する。データを推測で変換、暗黙に削除・公開しない。2027-01-03 合意: 利用者の明示的な新版適用を提供する。通常編集の履歴や利用者向けの旧版への切り戻しは提供しない。Card History は保全対象操作の直前の回答・個別設定等を、Card History Asset は参照画像を、インシデント対応用に期限付きで保全する。`event_type` で操作を区別し、初期の対象は `template_upgrade`（明示的な版更新）のみ。初期保持期間案は90日。将来は必要な操作を保全対象に追加できる。期限切れを定期削除し、ほかから参照されない削除対象画像のみ回収する。Card/Account 削除時は保全も削除する。具体的な更新導線・復旧権限・定期ジョブと保存期間の運用は後続レビュー（[物理設計 §8.1](./physical-database-design.md)）。自動更新を前提としない。

## 4. 入力フォーム・Web・カードの表示定義

Template Version は共通セクションを持つ。Template Field は所属セクション・順序、Input Component、Web Display Component とそれぞれの設定を指定する。入力フォームと読みやすいレスポンシブ Web 表示はこの構成を共有する。

カード版は Layout と Display Block によって自由に構成する。Display Block は単独 Field、複数 Field の型付き参照、または装飾のみを扱える。単一の回答を複数箇所に表示しても値を増やさない。複合ブロックも検索は構成 Field の意味単位で行う。Renderer（次期の呼称 Display Component）は値の表現、Input Component は入力だけを担当する。

### 4.1 Theme とデザインパターン

Theme は色・フォント・余白・枠などの視覚ルールを定義する。必要に応じ、同じ Template Version の Field・回答を維持したまま見た目を選択するデザインパターン（例: 標準 / ダーク）を Version 内に定義できる。初期段階で独立した Design テーブルやパターンの共有・販売を導入することは前提としない。

選択パターンの識別子・ユーザーが変更できる背景等の設定は Card 側に保持する案とする。既定の Template Version → 許可されたデザインパターン → 許可された Card 個別設定の順で解決する候補。固定背景などの上書き可否・パターンごとの配置変更範囲・利用者 UI は別途確定する。見た目のみの変更は回答・検索・公開可否を変更しない。公開済み版のパターンを直接書き換えない。

## 5. Layout Engine とレイアウトスキーマ

Layout Engine は開発者が追加する方式別の検証・描画実装。Template Version には layout_engine（方式 ID）、layout_schema_version（定義スキーマ版）、layout_definition（方式固有の JSONB）を持たせる方針。Template Version の版番号とは別の概念。

初期対応は現行のグリッド単位を使用する再帰的な row / col 配置のみとする。将来のグリッドや座標・重なり・回転による自由配置 Canvas は例であり、今すぐ実装するものではない。

同じ Display Block ID を方式固有の配置で参照する。次の JSON は概念例であり API / スキーマ確定ではない。

```json
{
  "layout_engine": "flow",
  "layout_schema_version": 1,
  "layout_definition": {
    "type": "row",
    "children": [
      { "type": "ref", "blockId": "name" },
      { "type": "ref", "blockId": "mic_meter" }
    ]
  }
}
```

```json
{
  "layout_engine": "canvas",
  "layout_schema_version": 1,
  "layout_definition": {
    "width": 1200,
    "height": 800,
    "items": [
      { "blockId": "name", "x": 100, "y": 40, "width": 420, "height": 64, "zIndex": 1 }
    ]
  }
}
```

Display Block は配置方式に依存しない。Field・正規化値・検索条件は Engine から独立する。公開時に方式・スキーマ版・参照・サイズ・表示能力・設定を検証し、未対応方式や参照切れを拒否する。既存版に必要な Engine / スキーマ互換性は維持する。任意 HTML・JavaScript は実行させない。画像出力と Web で公開範囲の認可を共通適用する。

## 6. 物理設計と移行（未確定）

識別・関係・版・検索条件はリレーショナルな制約を重視し、階層レイアウトやコンポーネント固有設定は JSONB とする方針。回答は Card × Field の型付き値を基本にし、カード全体の大きな JSON に検索を閉じ込めない。

- Template / Template Version と Field / Field Version の分離は採用済み。
- Template Field は版と Field Version の参照、コンポーネントキー等を通常の属性として持つ。入力／Web 表示固有設定は JSONB を候補とする。
- セクション・選択肢のテーブル化、カード回答の型別列・型別テーブル・JSONB と検索投影、索引、FK、RLS 等は実測・技術レビューで確定する。
- 現行の dataKey / block_pool / card_data を移行するときは Field ID・型・選択肢の明示マッピングを作り、曖昧な意味を推測で統合しない。現行版のスナップショットを保全して Card を参照付ける。
- DB・API・本番への適用は個別承認と検証が必要。既存匿名メーカー、URL、回答・公開範囲を維持する。

## 7. 検証項目

- バージョンの同一性、公開と切り戻しの原子性、旧版の表示・入力、廃止後の参照保全。
- 一つの Template に属する異なるバージョンのカード検索、互換な Field Version のみ比較できること。
- Layout Engine 変更前後の Field・回答・検索・公開設定の不変性、未知の方式や参照切れの拒否。
- 複合ブロック、同じ Field の重複表示、装飾のみのブロック、共通セクションによる入力・Web の一致。
- カード新版更新時の互換性・明示的な引き継ぎ、認可・検索投影・キャッシュ失効、旧メーカーへの回帰がないこと。

詳細なテストケース・ベンチマークは [RFC §10](./field-centric-profile-architecture.md) を基準とし、実装時に検証する。本書の変更のみでは実装済みとは扱わない。
