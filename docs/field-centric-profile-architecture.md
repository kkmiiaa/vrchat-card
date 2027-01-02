# RFC: Field 中心のカード・検索・表示アーキテクチャ

- 状態: Draft（基本方針を採用。2026-12-29 合意、2027-01-01 改訂（型・意味・入力・表示・バージョン・レイアウト方式）、2027-01-02 基準単位の責務を追記。物理設計・実装・リリースは個別レビュー対象）
- 物理設計レビュー案: [全テーブル・権限・検索設計](./physical-database-design.md) ／ [参照 PostgreSQL DDL](./physical-schema.sql)（未実装・未承認）
- 基準: develop の現行設計
- 対象: vaacard のプロフィール・カード・テンプレート、界隈・項目の管理、3 段階の検索、段階移行
- 関連: [UI 試作 PR #24](https://github.com/kkmiiaa/vrchat-card/pull/24)、[テンプレートバージョニング PR #17](https://github.com/kkmiiaa/vrchat-card/pull/17)

## 1. 背景と達成したいこと

vaacard は VRChat の自己紹介カードメーカーを起点に、界隈を問わずカードを作成・共有し、共通の情報から人を発見できるサービスを目指す。画像出力は重要な既存価値だが、URL で公開するために画像出力を必須としない。

今回の改訂では、1 アカウントに 1 プロフィールを持ち、用途や界隈に応じて複数のカードを作成する構成とする。カードは必ずテンプレートに紐づき、そのテンプレートは一つの界隈に属する。カードごとの入力値とテンプレートの表現、運営が管理する項目の意味を分離する。

- テンプレート作成者が、運営の標準項目を自由に組み合わせ、必要に応じて独自の項目を定義してテンプレートを作成できる。
- 運営は界隈ごとに推奨する項目を選び、異なるテンプレート間でも共通条件で検索できるようにする。
- テンプレートで利用が広がった項目を、運営の判断で界隈の推奨・検索項目に追加できる。
- 全体・界隈内・テンプレートの 3 段階でカードを検索できる。
- 既存の匿名・無料の VRChat 画像メーカーを変更・廃止せず、段階的に検証する。

非目標: 課金変更、特定フレームワークへの移行の即決、全テンプレートの移植、既存 DB や本番の変更、管理画面の一般公開。

前版の複数 Profile、テンプレートなしの公開、Profile Field Value、独立した Presentation、界隈横断の構造化検索は今回の構成では採用しない。以下を次期設計の基準とし、現行サービスの実装済み仕様とは区別する。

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
- テンプレートの更新が既存カードに影響する。PR #17 のファミリーとバージョンの分離を採用し、[バージョニング仕様](./template-versioning.md) を本 RFC に合わせて更新する。

新設計は develop の現行仕様を置換する提案であり、変更済みの仕様として扱わない。


## 3. 責務と管理主体

### 3.1 データ型・意味・入力・表現の分離

```mermaid
flowchart TD
    DT["Data Type：値の性質"] --> FV["Field Version：意味・基準単位・選択肢"]
    DT --> I["Input Component：入力 UI"]
    DT --> R["Display Component：値の表現"]
    FV --> TF["Template Field：採用・入力・Web 表示"]
    I --> TF
    R --> TF
    TF --> B["Display Block：カード上の表現"]
    R --> B
    E["Layout Engine：配置方式"] --> L["Layout：配置定義"]
    B --> L
    TH["Theme：視覚ルール"] --> TV["Template Version"]
    TF --> TV
    L --> TV
```

| 概念 | 責務 | 管理者 |
| --- | --- | --- |
| Data Type | 値の構造、単一・複数選択、順序の有無、型固有の制約・単位、正規化、比較演算、対応する入力・表現パターン | 開発者 |
| Input Component | 型に適合する入力・編集 UI。カード描画は担当しない | 開発者 |
| Display Component（旧称 Renderer） | 型に適合する値の表示 UI。入力は担当しない | 開発者 |
| Field / Field Version | 一意の意味、標準ラベル、説明、採用する Data Type、意味固有の基準単位・選択肢・意味上の順序 | 標準・推奨化済み Field は運営、それ以外は元のテンプレート作成者 |
| Community | 界隈の定義・分類 | 運営 |
| Community Field | 界隈で推奨・検索する Field と検索条件の提示 | 運営 |
| Template / Template Version | テンプレートの識別・管理主体・分類と、公開仕様の履歴 | テンプレート作成者 |
| Template Field | 採用 Field Version、共有セクション・順序、入力方法、Web 表示設定 | テンプレート作成者 |
| Display Block | カード上で参照する項目、表示コンポーネント、ラベル・枠等の組み合わせ | テンプレート作成者 |
| Layout Engine | 配置方法、レイアウト定義スキーマ、検証・描画 | 開発者 |
| Layout / Theme | 配置定義・色・書体・余白等。Template Version 内部の定義 | テンプレート作成者 |
| Account / Profile | 認証情報とユーザー共通プロフィール | ユーザー |
| Card / Card Field Value | カード単位の入力値・個別表示設定・公開状態 | ユーザー |

概念数を減らすこと自体を目的とせず、ユースケース、管理主体、変更理由、影響範囲に応じて責務を分離する。全概念を独立した DB テーブル・管理画面にするわけではない。

テンプレート作成者は標準 Field を自由に採用し、不足する意味は独自 Field として定義できる。Community Field は許可リストではない。既存 Field の意味・型・選択肢をテンプレート独自の設定で変更しない。入力・描画の互換性と公開・検索の安全性に従う。

Input / Display Component は対応 Data Type・対象媒体・設定スキーマを宣言する。同じ型に複数の入力・表示方法が対応でき、コンポーネントは複数型をサポートしてもよい。Field の意味を表示ラベルやコンポーネント名から推測しない。Data Type の比較演算と、Field・利用範囲・回答の公開／検索可否ポリシーは区別し、機微情報の扱いは維持する。

### 3.2 Data Type と Field の境界

Data Type はプリミティブ型ではなくサービス上の値の性質であり、定義を追加・変更できるのは開発者だけ。単一／複数選択、順序の有無、型固有の範囲・単位・比較演算は Data Type に属する。Field は意味固有の基準単位を含む意味の定義に徹し、入力・表示方法は保持しない。

型名と初期実装範囲は候補であり、後続の型カタログ設計で確定する。

| Data Type（仮称） | 正規化値・性質 | 比較演算の例 |
| --- | --- | --- |
| text | 文字列 | 一致・部分一致 |
| number | 数値 | 等値・大小・範囲 |
| percentage | 0..100 の数値、単位 % | 等値・大小・範囲 |
| boolean | true / false | 一致 |
| nominal_single | 順序なし選択肢 ID 一つ | 一致 |
| nominal_multi | 順序なし選択肢 ID の集合 | いずれか／すべての包含・集合一致 |
| ordinal_single | 順序あり選択肢 ID 一つ | 等値・大小・範囲（順序比較） |
| date | 日付 | 等値・前後・期間 |
| url / image | URL / 画像参照 | 原則構造化検索なし |

順序尺度の複数選択などは需要と比較演算を明確にして追加する。Field は具体的な選択肢（言語、プレイ環境等）を安定 ID とラベルで定義し、順序尺度なら意味上の順位も定義する。順位は間隔尺度ではなく、順位差の算術演算を前提としない。名義尺度の見た目の順番は意味上の順位ではない。真偽値など型に固有の値集合は Data Type の責務とする。

#### 基準単位の責務（2027-01-02 合意）

単位は一律に Data Type に属するのではなく、型固有の単位と意味固有の基準単位を区別する。

| Field の例 | Data Type | 基準単位 | 定義する場所 |
| --- | --- | --- | --- |
| 身長 | number | cm | Field Version |
| 体重 | number | kg | Field Version |
| プレイ歴 | number | 年 | Field Version |
| フレンド数 | number | 人 | Field Version |
| マイク ON 率 | percentage | % | Data Type |

単位付きの数値 Field のために、cm・kg・年などの個別 Data Type を追加する必要はない。型固有の単位を持たず、意味固有の単位を許容する Data Type（例: number）では Field Version に任意の基準単位を定義できる。単位が不要なら定義しない。単位は正規化された数値の意味の一部であり、値とともに Field Version に従って解釈する。型固有の単位がある場合（例: percentage の %）は Field で重複定義・上書きしない。

Field の管理者（運営または独自 Field の作成者）がこの基準単位を定義・管理する。採用側の Template Field・Input / Display Component・Display Block は参照する Field Version または Data Type の基準単位を入力・表示に利用し、独自設定で値の単位を変更しない。単位変換が必要になった場合は開発者が対応する型や変換規則を追加する。初期段階では単位の自由な入力変換・換算を前提にしない。

◎○△✕、星、バーは表現パターンであり、Field の選択肢の意味や保存 ID と分離する。固定段階数の表現は選択肢数の適合性を検証する。標準ラベルと表示上のラベル・アイコン・装飾を区別し、表示が Field の意味を変えないようにする。

### 3.3 例: マイク ON 率

| 層 | 定義例 |
| --- | --- |
| Data Type | percentage、内部値 number、範囲 0..100、単位 %、範囲比較、数値・バー・円形ゲージ等 |
| Field | vrchat.mic_on_rate（安定した識別キー）、マイク ON 率、percentage を参照 |
| Input Component | slider / number-input |
| Template Field（Simple） | 採用 Field、スライダー入力、セクション、Web 用数値表示 |
| Template Field（Glass） | 採用 Field、数値入力、セクション、Web 用数値表示 |
| Display Block（Simple / Glass） | 同じ Field をバー / 円形ゲージでカード上に表示 |
| Card Field Value | ある Simple カードは 80、別の Glass カードは 30 |
| Community Field | VRChat の推奨・検索項目 |

表示設定は正規化値を書き換えない。0 は有効な回答で未入力と区別する。初期表示値は回答確定前に検索しない。検証・正規化は Data Type の規則に従う。

## 4. 論理モデル

関係が交差しないように、所有関係、項目定義、界隈の分類に分けて示す。図には同じ論理エンティティが複数登場するが、別のデータを意味しない。

### 4.1 Account・Profile・Card・Template

```mermaid
erDiagram
    ACCOUNT ||--|| PROFILE : has
    ACCOUNT ||--o{ CARD : owns
    TEMPLATE ||--o{ TEMPLATE_VERSION : versions
    TEMPLATE_VERSION ||--o{ CARD : defines
```

- Account : Profile = 1 : 1。Profile は表示名などのユーザー共通情報を扱い、ユーザーの公開カード一覧を表示できる。
- Account : Card = 1 : N。アカウントは 0 枚以上のカードを持つ。一枚のカードの所有者は一人。
- Card は公開済み Template Version を一つ参照し、Template をそこから導出する（Card : Template = N : 1）。同じテンプレートを複数カードで再利用できる。
- カードは検索・共有・入力値の管理単位とする。プロフィールにはカードごとの回答を集約して保存しない。
- テンプレートのないカードは作成しない。汎用的なデザインを提供する場合もテンプレートとして管理する。
- カードは Web と画像等の表示を持ち得るが、媒体ごとに別のカードや入力値を作る必要はない。

### 4.2 Template Field と Card Field Value

```mermaid
erDiagram
    TEMPLATE_VERSION ||--o{ TEMPLATE_FIELD : defines
    FIELD ||--o{ FIELD_VERSION : versions
    FIELD_VERSION ||--o{ TEMPLATE_FIELD : referenced_by
    TEMPLATE_FIELD ||--o{ CARD_FIELD_VALUE : constrains
    CARD ||--o{ CARD_FIELD_VALUE : owns
```

Template Field は Template Version 内の項目定義であり Field Version を固定参照する。Card Field Value はカードの回答側であり、横断検索の識別子は安定した Field ID とする。

- Template Field は Template Version と Field Version の関係を表現する。Template Version が共有セクションを定義し、Template Field は所属セクション・順序・入力と Web 表示のコンポーネント・設定を指定する。フォームと Web 版はこの構成を利用する。カード版は Layout / Display Block が担当する。
- 作成者にとっては、Template Field の追加操作で既存の標準 Field を選ぶか、自分で新しい項目を定義するかを選択できる。新規項目の場合は、内部で意味・型を持つ独自 Field を登録し、その Field を参照する Template Field を設定する。両者を別々に操作する必要はない。
- 独自 Field にも安定した Field ID を割り当てる。再利用可能として公開した独自 Field は、他の作成者も同じ Field ID を参照する Template Field として採用できる。参照した作成者には Field 自体の編集権限を与えず、自分の Template Field の入力・表示設定のみ編集できる。テンプレート内検索は、標準・独自の区別ではなく、そのテンプレートに採用されている検索可能な Field を対象にする。
- Card Field Value は Card が所有する。対応する Template Field が指定する Field Version の選択肢・基準単位と Data Type の規則で検証する。同一カードに Field ごとに一つの論理値を持つ。複数選択などは値の型で扱う。
- Card の Template に含まれない Field の回答を新規登録しない。Template Field とカードの所属テンプレート（実際には採用バージョン）が一致することを保証する。
- Card Field Value は同じユーザーの別カードと独立する。同じ Field でも回答が異なり得る。ユーザーによる明示的なコピー、初期値の引き継ぎ、自動同期の有無は後続設計で決める。
- 装飾や背景、区切りなどは Field を必要としない表示設定として扱う。同じ Field を複数箇所に表示しても回答は増やさない。

### 4.3 Community と Field・Template

```mermaid
erDiagram
    COMMUNITY ||--o{ COMMUNITY_FIELD : recommends
    FIELD ||--o{ COMMUNITY_FIELD : referenced_by
    COMMUNITY ||--o{ TEMPLATE : classifies
```

Community Field と Template Field は同じ Field をそれぞれ参照する独立した関係である。

```mermaid
flowchart LR
    CF["Community Field<br/>界隈での推奨・検索"]
    F["Field<br/>共通の意味・ID"]
    TF["Template Field<br/>テンプレートでの採用"]
    CF --> F
    TF --> F
```

- Community Field は界隈の推奨・検索項目であり、テンプレートが利用できる項目の許可リストではない。推奨と検索提示を独立設定にする案、および検索 UI が参照する Field Version の指定方法は後続レビューで確定する。
- 界隈に紐づくテンプレートがすべての Community Field を採用する必要はない。逆に Community Field に未登録の Field を採用できる。
- Community : Template = 1 : N。一つの Community は 0 個以上の Template を持ち、一つの Template は必ず一つの Community に属する。Community と Template の多対多の中間エンティティは次期論理モデルに設けない。
- カードの界隈は Card → Template Version → Template → Community で導出する。カードに別の界隈を設定せず、ユーザー本人の所属とも区別する。
- テンプレート作成者は対象界隈の Community Field を参考にしつつ、採用する Field を自由に設定できる。異なる界隈で似たテンプレートが必要な場合も、Field、Input Component、Display Component、レイアウト定義を再利用できる。
- 公開済みテンプレートの界隈を変更すると既存カードの検索範囲にも影響するため、暗黙の変更・公開範囲の拡大を認めない。登録・承認権限、界隈変更時の扱いは別途レビューする。界隈を選ばない作成導線（PR #24 の試作）との整合も要確認。

### 4.4 論理エンティティと制約

| エンティティ | 主な属性・制約（物理定義ではない） |
| --- | --- |
| Account | id、認証・アカウント情報 |
| Profile | account_id（一意・必須）、slug、共通情報、公開状態 |
| Card | id、account_id（必須）、template_version_id（必須）、共有用識別子、公開状態、個別表示設定 |
| Field | field_id、stable_key（一意）、標準／独自の区分、管理主体、再利用公開方針、lifecycle。ID は再利用しない |
| Field Version | field_id、version（組で一意）、Data Type の参照、label、description、意味固有の基準単位（型が許容する場合）、options（安定 ID・順位）。公開済み定義は原則不変 |
| Template | template_id、community_id（必須・一つ）、owner、name、description、status、current_version_id（提供版、未公開なら未設定可） |
| Template Version | template_id、version（組で一意）、状態、共有セクション、カード表示ブロック、Layout Engine とスキーマ版、配置定義、Theme、提供するデザインパターン（必要な場合）。公開済み定義は原則不変 |
| Template Field | template_version_id、field_id（組で一意）、field_version_id、セクション・順序、入力と Web 表示のコンポーネント・設定 |
| Card Field Value | card_id、field_id（組で一意）、field_version、canonical_value、公開・検索方針、updated_at |
| Community | id、slug（一意）、label、lifecycle |
| Community Field | community_id、field_id（組で一意）、推奨・検索提示設定、順序。現在の設定と変更履歴を扱う |

Card Field Value の Field Version は同一の field_id に属し、カードの Template Version の Template Field と整合すること。異なる互換バージョンの検索には明示的な互換性規則を適用する。直接 FK と複合制約・検証の選択は物理設計で決める。Account と Profile の 1:1 は登録フローと参照制約で保証する。

Template と Template Version、Field と Field Version は別テーブルにする。ID はテンプレート・意味の同一性、Version は公開仕様。Template Field は Template Version の一部で、独立した公開バージョンを設けない。Community Field は Field ID を参照し、界隈の現在の設定と監査履歴を管理し、過去の回答・Template Version を書き換えない。

### 4.5 全体構造

```mermaid
erDiagram
    ACCOUNT ||--|| PROFILE : has
    ACCOUNT ||--o{ CARD : owns
    COMMUNITY ||--o{ TEMPLATE : classifies
    COMMUNITY ||--o{ COMMUNITY_FIELD : recommends
    FIELD ||--o{ COMMUNITY_FIELD : referenced_by
    FIELD ||--o{ FIELD_VERSION : versions
    TEMPLATE ||--o{ TEMPLATE_VERSION : versions
    FIELD_VERSION ||--o{ TEMPLATE_FIELD : referenced_by
    TEMPLATE_VERSION ||--o{ TEMPLATE_FIELD : contains
    TEMPLATE_VERSION ||--o{ CARD : defines
    CARD ||--o{ CARD_FIELD_VALUE : owns
    FIELD ||--o{ CARD_FIELD_VALUE : identifies
```

Data Type、Input / Display Component、Layout Engine は開発者のレジストリで管理できる。セクション・Display Block・Layout・Theme は Template Version 内の構成で、独立した DB テーブル・管理画面を必須にしない。詳細は [バージョニング仕様](./template-versioning.md) を参照する。

## 5. Field の標準化と界隈への推奨

Field の意味と ID はテンプレートや界隈との関連から独立させる。標準 Field の登録・変更・廃止、界隈と Community Field の管理は運営が行う。テンプレート作成者は Template Field の追加時に独自 Field を定義できる。独自 Field は推奨前は作成者が管理し、運営が Community Field に推奨化する際に意味・Data Type の参照・基準単位・選択肢の管理権限を運営へ移す。推奨前でも公開された独自 Field は、別のテンプレート作成者が自由に採用できる。非公開の独自 Field は作成者の管理範囲内でのみ新規採用できる。Field の公開は定義の再利用を許可するものであり、ユーザーの回答を公開するものではない。推奨前の定義管理権限は元の作成者に限定し、参照先の Template Field を管理する権限とは区別する。他のテンプレートが参照している Field の非互換な変更や廃止は、既存参照・回答の保全とバージョン管理に従う。意味が異なる項目は同じ型でも別 Field とし、ラベルの変更だけでは Field の ID を変えない。選択肢の表示名と安定 ID を分ける。

意味が変わる場合は別 Field とする。選択肢追加・名称修正は意味・型が不変なら互換な Field Version とできる。選択肢廃止・順序変更や Data Type 変更は既存値と比較演算への影響を審査し、非互換な場合は別 Field または明示的な移行を設計する。型固有の単位や制約は Data Type 側、意味固有の基準単位は Field Version 側で管理する。基準単位の変更（例: cm から m）はラベル修正とは異なり、同じ保存値の意味が変わる。単位の同一性・互換性を確認し、換算を明示的に設計できない値を同じ検索条件で比較しない。意味そのものが変わるなら別 Field とする。既存の公開版と回答を暗黙に変更しない。互換性が確認できない値は同じ検索条件で比較しない。廃止済み Field・選択肢の ID は再利用しない。

### 5.1 推奨化の流れ

テンプレート作成者は、界隈の推奨項目に限らず標準 Field を採用し、足りない項目は独自に定義する。運営はテンプレートごとの利用状況を確認し、需要のある Field（独自 Field を含む）の意味・型・制約・検索上の妥当性を審査して Community Field に追加・推奨できる。

```mermaid
flowchart TD
    A["テンプレート作成者が標準・独自 Field を採用"]
    B["テンプレート・カードで利用"]
    C["運営が利用実績・意味・型を確認"]
    D["独自 Field は元の作成者の承認を得て標準化"]
    E["対象界隈の Community Field として登録・推奨"]
    F["界隈内検索に共通条件を提示"]
    A --> B --> C --> D --> E --> F
```

例: VRChat 界隈で「マイク ON 率」が当初は一部のテンプレートだけに存在し、その後利用が広がった場合、運営は VRChat の Community Field に当該 Field を追加できる。

ここでいう移行（推奨化）は、既存の Template Field や回答を移動させる処理ではない。同じ Field ID を参照する Community Field を追加または有効化し、独自 Field の場合は元の作成者の承認を得て Field 定義の管理権限を運営へ移し、標準 Field として他の作成者にも提供する。承認が得られない独自 Field は推奨化しない。標準化された Field を全体検索の構造化フィルターに自動追加することはない。テンプレート作成者は推奨後も Template / Template Field（入力方法、Web 表示）およびカード配置の編集を続けられるが、推奨された Field の意味・Data Type の参照・基準単位・選択肢を変更できない。運営も既存値と非互換な変更はバージョン・移行のルールに従って管理する。

既存カードの値・表示・公開権限は変更しない。従来合意の推奨・検索をまとめて解除する操作では、標準 Field、運営の定義管理権限、既存回答を維持する。他の界隈の推奨設定には影響させない。意味や型が似た Field を自動統合しない。既存の標準 Field と重複している場合は運営が意味・型・単位・選択肢・制約の互換性を審査し、統合や値の移行が必要なら別途明示的な対応を設計する。

運営の判断材料は公開テンプレートの採用数・独立した作成者数、当該界隈の採用カード数、回答率、採用カバレッジ、検索可能率（必要に応じ検索需要）とする（第7.2節）。指標は対象界隈ごとに集計し、作成・利用実績に基づく手動判断とする。当初は固定の数値閾値や人気度による自動推奨・自動移管を導入しない。意味の重複、単位、選択肢、機微情報、検索上の妥当性も審査する。管理画面の詳細、承認・監査の実装は後続設計とする。

## 6. 作成・入力・表示

1. テンプレートを選ぶ（界隈からテンプレートを探す導線も可能）。
2. 現在提供する Template Version のセクション・Template Field に従い入力する。Field Version の意味・基準単位・選択肢、Data Type の検証規則、適合する Input Component に従う。
3. Card と Card Field Value を保存し、採用 Template Version を固定する。Web とカードの表示定義でプレビューする。
4. ユーザーが公開を選択すると、画像出力を行わなくてもカードの URL を共有できる。
5. 同じ Card Field Value から Web 表示や画像を生成する。プロフィールには公開を許可したカードを掲載する。

界隈の推奨項目はテンプレート作成時に提示できるが、エンドユーザー向けフォームに未採用 Field を自動追加しない。公開範囲やテンプレートバージョンの変更時に回答を暗黙に公開・削除しない。別テンプレートへの変更は、対応 Field の値の引き継ぎなどを含め別途設計する。

Web 版と入力フォームは Template Version の共通セクション・Template Field の並びを使用する。Web はレスポンシブとし、カード版とは別の表示コンポーネントを選べる。カード版は Layout が Display Block を配置する。画像の固定サイズでは可読性、項目数、文字あふれを検証し、勝手な短縮や非表示をしない。ユーザーが変更可能なデザイン設定の範囲は別途決める。

### 6.1 カードのデザインと Layout Engine

Display Component は値の表現、Display Block は Field の参照・表示方法・ラベル・枠等の構成、Layout はブロックの配置、Theme は色・書体・余白等の視覚ルールを担当する。Display Block は単一 Field、複数 Field の組み合わせ（例: OK・NG グリッド）、または装飾のみを扱える。同じ Field を複数のブロックに表示しても回答を増やさない。複合ブロックもそれぞれの Field ID で検索する。

カード版の配置は特定のグリッドに固定しない。Template Version が開発者の提供する Layout Engine（方式識別子）、レイアウトスキーマ版、配置定義を指定する。Engine は方式固有の JSON 定義を検証・描画し、Display Block は方式に依存しない共通の参照単位とする。現行のグリッド単位を使う再帰的な縦横配置のみを初期対応とし、将来はグリッド、座標・重なり・回転を持つ自由配置 Canvas 等を追加できる。新 Engine のために Field・回答・検索を変更しない。Engine のスキーマ版は Template Version の版とは区別し、旧仕様の描画互換性を維持する。

Layout・Theme・Display Block・デザインパターンは Version 内の定義とする。将来独立した Design を共有・販売する需要が生じた場合の切り出しや、複数パターンの提供条件は別レビューとする。見た目のみの変更で Field の意味・回答・検索可否を暗黙に変えない。

将来のユーザー制作テンプレートは標準・独自 Field、許可済み Input / Display Component、Layout Engine と宣言的な設定で構成する。公開時に参照・型・互換性・レイアウトのスキーマ・設定を検証する。任意 JavaScript や HTML を実行させない。公開・審査・通報・著作権・運用負荷は別レビューとする。

## 7. 3 段階の検索

検索の対象は公開・検索許可済みの Card とする。プロフィールはカードの所有者に関する共通情報であり、複数カードの入力値を統合する検索単位ではない。

| 検索範囲 | 母集団 | 文字列検索 | 構造化フィルター |
| --- | --- | --- | --- |
| 全体検索 | 全公開・検索対象カード | あり | なし |
| 界隈内検索 | 指定した Community に分類された Template を使う公開・検索対象カード | あり | Community Field のうち検索対象に設定された Field |
| テンプレート検索 | 指定した Template に属する全 Template Version を使う公開・検索対象カード | あり | 採用 Field のうち型・公開・検索ポリシー上利用できる Field |

全体検索は文字列検索のみとし、全体共通の Global Field や、任意の Field を指定する構造化検索は導入しない。検索対象となる文字列（カード名、プロフィール共通情報、公開許可された回答の文字列表現など）、マッチ方式、ランキング、並べ替えは別途決める。任意の回答や非公開データを検索インデックスに含めない。

```mermaid
flowchart TD
    A["公開・検索許可済み Card"]
    A --> B["全体検索"]
    A --> C["界隈内検索"]
    A --> D["テンプレート検索"]
    B --> E["文字列のみ"]
    C --> F["文字列 + Community Field"]
    D --> G["文字列 + Template Field"]
```

界隈内検索に、テンプレート固有の Field を自動的に足さない。テンプレート検索では、Community Field に未登録でもそのテンプレートに採用されている検索可能 Field を条件にできる。逆に Community Field に登録されていても、そのテンプレートに採用された版がない Field は提示しない。テンプレート検索では旧版も対象に含める。現行版のみの条件提示か、旧版も含む条件提示かは後続レビューとする。

### 7.1 構造化検索の例

次の一覧は説明用の架空データ。VRChat 界隈の Community Field として「使用言語」と「マイク ON 率」が推奨・検索対象になっているとする。

| テンプレート | 採用する Field | カードの回答 |
| --- | --- | --- |
| Simple | 使用言語、マイク ON 率 | 日本語、80% |
| Glass | 使用言語、マイク ON 率、活動時間 | 日本語、90%、夜 |
| Mini | 使用言語 | 日本語 |

- 全体検索: 文字列のみ。「マイク ON 率 80% 以上」という数値条件は指定できない。
- VRChat 内検索: 「使用言語に日本語を含む」「マイク ON 率が 80 以上」の条件で Simple と Glass が一致する。Mini はマイク ON 率を持たないため数値条件に一致しない。
- Glass テンプレート検索: 上記に加え Glass が採用する「活動時間」を条件にできる。活動時間が Community Field に未登録でもよい。

比較演算は Data Type が定義する（数値範囲、名義尺度の選択肢一致、順序尺度の順位比較、複数選択包含など）。Field Version の選択肢 ID と意味上の順位を用いて演算する。検索条件は Field ID を指定し、互換な Field Version と正規化値を比較する。数値の検索条件はその Field の基準単位（または型固有単位）で解釈する。異なる基準単位の保存値を明示的な互換・換算規則なしに直接比較しない。同じ Data Type でも意味の異なる Field は混在しない。Community Field は検索条件の提供範囲であり、ユーザーの公開・検索許可を超えない。複数条件の AND は同一カード内の各回答に対して評価する。別カードにある回答を合成しない。

フィルター指定時、Field の未採用・未回答・非公開・非互換な値は条件を評価できないため一致しない。未指定時はそれらを理由に母集団から除外しない。0、false、空配列、明示的な「回答しない」と未回答は型・ポリシーに応じ区別する。

### 7.2 検索品質・項目の推奨に必要な計測

| 指標 | 定義例 |
| --- | --- |
| テンプレート採用数 | 該当 Field を採用する公開テンプレート数（界隈別） |
| 採用作成者数 | 該当 Field を採用した公開テンプレートの異なる作成者数（界隈別） |
| 採用カード数 | 該当 Field を含むテンプレートバージョンを使う対象カード数（界隈別） |
| 採用カバレッジ | 該当 Field を含むテンプレートを使用する対象カード数 / 界隈の対象カード数 |
| 項目入力率 | 有効な回答のある対象カード数 / 該当 Field を持つ対象カード数 |
| 検索可能率 | 公開・検索許可済みで有効な回答のあるカード数 / 検索範囲の対象カード数 |
| 組み合わせカバレッジ | 指定した全 Field が検索可能なカード数 / 同じ母集団 |
| ゼロ件率 | 有効な検索のうち結果が 0 件だった割合 |
| 鮮度・発見成果 | 回答の更新時点、検索後のカード閲覧、任意のリンク利用等 |

期間・対象範囲・匿名閲覧とログイン後の区別を計測仕様で固定する。テンプレート採用数が多くても実際の回答率が低い可能性があるため、推奨判断では採用と回答を分けて見る。公開・検索の許可がない値を利用者向け件数や候補に含めない。

### 7.3 公開・検索・表示の独立

- 入力したこと、Web に表示されること、検索可能であることを別に扱う。個別公開設定を提供する UX・粒度は後続設計とする。
- 未公開のカード・プロフィール・回答は検索、件数、候補、キャッシュ、OGP、画像などから推測できないようにする。
- テンプレートの表示・検索設定はユーザーの公開権限を超えない。表示しない項目を検索できるかはユーザーの明示的な検索許可と Field のポリシーに従う。
- 機微情報は公開・検索を既定で許可しない。項目ごとの取り扱いを審査する。
- 公開停止・削除・設定変更時に検索インデックス、キャッシュ、媒体の失効・再生成を保証する。第三者が保存済みの公開画像の回収は保証できない。

## 8. 技術選定（未確定）

論理モデルを先に合意し、既存技術を制約としない。現時点では Next.js / Supabase (PostgreSQL) / Vercel を用いた比較検証を第一候補とする。変更しないことを決めたわけではない。

| 領域 | 第一候補 | 評価対象・代替 |
| --- | --- | --- |
| カタログ・関連・アクセス制御 | リレーショナルモデル | 型安全性、制約、監査、運用・移行コスト |
| 値の格納 | Card × Field の型付き値（EAV を含む候補） | 型別テーブル、JSONB + 型別索引、安定した選択肢 ID、書き込み整合性 |
| 検索 | PostgreSQL 上の公開検索データ・文字列と型別インデックス | 検索投影、独立検索エンジン、同期・公開停止の失効・費用 |
| 入力・表示 | 既存レジストリの再編、宣言的レイアウト | モバイル互換、安定性、開発工数。他のフロントエンド技術も候補 |
| 画像出力 | 現行方式との比較を含むクライアント生成 | SVG/Canvas/ヘッドレス生成、日本語フォント、可読性、CORS、プライバシー、費用 |
| 配信 | Web と画像公開の分離 | キャッシュ失効、Storage 認可、月額負荷 |

物理設計は、識別子・参照・バージョン・検索対象のリレーショナルな制約を重視し、配置やコンポーネント固有設定など可変の定義は JSONB を候補とするハイブリッド構成とする。Template / Template Version、Field / Field Version は別テーブル。Card Field Value は Card × Field の型付き値を基本とし、カード全体の単一 JSON に検索対象を閉じ込めない。選択肢・セクションの行／JSONB の選択、型別列・型別テーブル・JSONB＋検索投影等の具体方式と索引は次期レビューで確定する。論理構造を EAV や JSONB などの物理方式に固定しない。合成データ 1万 / 10万 / 100万 Card を候補に、全体の文字列検索、界隈・テンプレート内の 1/3/5 条件、ページング・並べ替え、更新・失効、インデックス容量、p50/p95、費用を比較する（仮定した規模であり実利用数ではない）。検索投影を採用しても認可の正本は元データとし、古い投影による漏えいを許容しない。

大幅な技術変更は検証結果（既存構成の問題、代替の優位性、移行・運用コスト）を ADR で説明し、合意後に実装する。

## 9. 段階移行の方針

現行 develop を一括置換しない。既存のコンポーネントとレイアウトは活用可否を個別評価する。

| 現行要素 | 移行先 |
| --- | --- |
| ComponentDef | Data Type / Input Component / Display Component に責務分割 |
| Block Pool の dataKey と blockConfig | Field / Field Version・Template Field・Display Block の設定に分割 |
| templates.form_sections | Template Field / テンプレートのフォーム定義 |
| card_layout / web_layout | Template Version の Layout Engine・カード配置定義、Web は共通セクション・Template Field の表示設定 |
| cards.card_data | Card Field Value（互換性を確認できた値のみ） |
| cards.template_id | Template Version への必須・固定参照。Template はそこから導出 |
| community_templates | Template の必須 Community 参照（一テンプレートにつき一界隈） |
| テンプレート固有探索 | 全体・界隈・テンプレートのカード検索 |

- template_id / 旧 dataKey / 旧型・選択肢をキーとする明示的な移行マッピングを作る。単純なキー一致で統合しない。
- 既存のテンプレートと界隈の関連付けが複数または未設定の場合は、移行先の界隈を明示的に確認する。機械的に一つを選択したり、既存カードを新しい界隈に公開したりしない。
- Simple と Glass の共通項目を比較し、フレンド申請等の異なる型を変換できる範囲を検証する。曖昧な値は保全し、推測で変換しない。
- 既存 user/profile/card の個人名義、公開範囲、URL を維持する。別カードの回答を一つにまとめない。新しい検索面への公開を自動許可しない。
- 新基盤は実験導線で検証し、既存匿名メーカーの localStorage、画像保存、SNS 共有、登録不要の価値を守る。
- 隔離環境の匿名化・合成データで移行前後の件数・値・表示・認可を照合し、旧読み取り経路と巻き戻し手順を確保してから本番を検討する。
- PR #20 の未完了のセキュリティ対策は別途継続する。

## 10. 検証計画

| 検証 | 合格条件 |
| --- | --- |
| 所有関係 | 1 Account : 1 Profile、1 Account : N Card、各 Card に必ず一つの Template、各 Template に必ず一つの Community。同一テンプレートの複数カードでの再利用が可能 |
| 回答の独立性 | 同一ユーザーの別カードに異なる回答を保存でき、互いに上書きされない |
| テンプレート作成 | Community Field に未登録の標準 Field を使え、独自 Field を定義できる。公開された独自 Field は別作成者も同じ ID で採用できるが、定義の無断変更・非公開 Field の無断採用・互換性のない入力や描画は拒否 |
| 推奨化 | 運営が利用実績を確認し、独自 Field の元の作成者が承認してから同じ Field ID の定義管理権限を運営へ移し、標準 Field・対象界隈の Community Field として提供。作成者は Template Field の設定を維持し、値・公開許可は変わらない。未承認・自動昇格を拒否し、推奨解除でも標準 Field・既存回答は維持 |
| Web 公開・描画 | 画像未生成でも URL で閲覧でき、媒体・描画変更で値・検索結果が変わらない |
| 全体検索 | 文字列検索のみ。構造化フィルターが提示・実行されない |
| 界隈内検索 | 指定界隈のテンプレートを使うカードのみ。Community Field でテンプレート横断検索が成立 |
| テンプレート検索 | 指定テンプレートのカードのみ。Template Field の範囲で検索できる |
| 複数条件 | 同一カードの値で AND を判定し、他のカードの回答・未回答・非公開を混入させない |
| バージョン | 公開版の定義を固定し、新版公開・提供版切り戻しで既存カードの値・表示・公開範囲を変更しない。テンプレート検索は版を横断し、互換 Field を比較できる |
| Data Type / Field | percentage の範囲・単位、名義・順序、単一・複数の規則が Data Type にあり、選択肢 ID・意味上の順位・意味固有の基準単位が Field Version にある。number で cm・kg の Field が作れ、型固有の単位は上書き不可、単位の異なる値を無断で比較しない。表示変更で値・比較が変わらない |
| 入力・Web・カード表示 | 共有セクション・Template Field の入力と Web 出力、独立したカード配置、複合・重複表示、装飾ブロックが値を追加・変更しない |
| Layout Engine | 方式・スキーマ版の互換性を検証し、旧版の描画を維持。新 Engine を追加しても既存回答・検索を変更しない |
| 権限 | 非所有者の変更拒否、定義の管理権限、公開停止後の検索・キャッシュ失効 |
| 互換性 | 旧メーカーの匿名画像作成・ダウンロード・共有、既存 URL と保存値の回帰なし |
| 運用性 | 新界隈・テンプレートの追加工数、Field 採用数・回答率・検索可能率を測定 |

事業上の仮説: テンプレート制作工数の削減と種類の拡大、項目の検索カバレッジの改善、URL 共有による新規作成の増加。実利用の作成完了率、共有経由の作成、検索成功、再訪、運営工数で検証し、成長や収益への効果を事前に断定しない。

## 11. 合意事項と後続レビュー

### 基本方針（今回の議論を反映）

- [x] 1 アカウントに 1 プロフィール、複数カード。各カードは一つのテンプレートに必ず紐づく。
- [x] Data Type が値の構造・型固有の制約／単位・比較演算・対応する入力／表現パターンを管理し、Field は意味・意味固有の基準単位・選択肢／順位に徹する。単一／複数選択と順序／名義尺度は Data Type の性質とする。
- [x] 入力と表示コンポーネントを独立させ、Template Version 内のセクション・Template Field が入力フォームと Web 版を構成する。カード版は Display Block・Layout・Theme を使用する。
- [x] Template と Template Version、Field と Field Version は別テーブル。公開版は原則不変で、Card は採用版を固定する。Template の current_version_id が提供版を指定する。Template Field は独立バージョンを持たない。
- [x] Layout Engine は開発者が提供し、Template Version は方式・スキーマ版・配置情報を保持する。初期は既存方式のみとし、将来の自由配置を可能にする。Display Block は方式に依存しない。
- [x] リレーショナルな識別・参照・版・検索用値と、可変な配置／コンポーネント設定の JSONB を分ける。
- [x] 基礎的な界隈・標準 Field・Community Field は運営が管理する。
- [x] Community : Template = 1 : N。Template は一つの Community に必ず属し、Card の界隈は Template から導出する。Field は界隈に依存しない。
- [x] Template / Template Field は将来的にテンプレート作成者が管理し、Community Field に制限されずに標準 Field の採用・独自 Field の新規定義ができる。Field の意味と Template Field の入力・表示設定は分離する。
- [x] 公開された独自 Field は、他のテンプレート作成者も同じ Field ID で再利用できる。推奨前の Field 定義の編集権限は元の作成者に限定する。
- [x] 運営が利用の広がった Template Field の参照先 Field を Community Field として手動で推奨できる。独自 Field の推奨化では元の作成者の承認を得て同じ Field ID の定義管理権限を運営に移し、標準 Field にする。Template Field の設定は作成者が管理し続ける。採用実績・回答率等を判断材料とし、自動昇格・自動統合は行わず、推奨解除後も標準 Field と既存回答を維持する。
- [x] 全体検索（文字列のみ）、界隈内検索（Community Field）、テンプレート検索（Template Field）を提供する。
- [x] 既存技術を絶対条件にせず、既存メーカーと公開 URL の価値を維持する。

### 設計案・要レビュー

- [ ] カード単位の回答管理を前提とした値の引き継ぎ、共通 Profile 情報の範囲・公開方針を確定する。
- [ ] Template の界隈設定・承認権限、公開済みテンプレートの界隈変更、界隈を選択しない作成導線の扱いを確定する。
- [ ] Data Type の初期カタログ・比較演算・コンポーネント互換性の詳細、Field Version の互換性判定と明示的な移行、新版へのカード更新・削除された値の扱いを確定する。
- [ ] Community Field の推奨・検索条件の独立設定、検索 UI が参照する Field Version、旧 Template Version の検索項目提示方法、デザインパターンの提供・ユーザー編集可能範囲を確定する。
- [ ] 独自 Field の追加時の制約・廃止、再利用公開の初期値・公開停止時の既存参照、推奨化の管理画面・承認監査の実装、互換な既存 Field へ移行する場合の具体的な手順を確定する。
- [ ] 文字列検索の対象・マッチ方式・並べ替え、構造化フィルターの詳細、公開・検索・表示ポリシーと計測方法を確定する。
- [ ] 物理データモデル、API 契約、技術選定の比較検証と ADR、旧カードの段階移行・切り戻し・リリース条件を確定する。
- [ ] PR #24 の UI・データ契約との整合（カードと界隈の多重度、値・公開範囲、3 段階検索）を確認し、後続 PR に反映する。

本 RFC は採用した構想の設計レビューを継続する場であり、個別の実装・マージ・本番移行・課金変更を包括的に許可するものではない。

## 12. 開発・レビューの分担

| 領域 | 主担当 | 方針 |
| --- | --- | --- |
| UI / UX、ビジュアルデザイン、画面遷移 | Claude（実装担当） | 現行 UI を踏襲する必要はない。新しい体験を独立 PR で可視化する |
| データモデル、DB、検索、データ品質 | ChatGPT（設計・レビュー担当） | 実装 PR と実 DB の整合性を確認し、指摘・改善案・検証結果を提示する |
| プロダクト方針、採用・リリース判断 | 運営者 | UI・データ基盤のレビュー結果を踏まえて決定する |

初期 UI は、テンプレート選択・カード入力・プレビュー・URL 公開、プロフィールのカード一覧、3 段階検索、運営向け Field カタログと Community Field 管理、将来のテンプレート作成者向け項目設定を対象候補とする。モックデータと型付きの境界契約で検証し、既存 DB の変更を前提としない。PR #24 の既存試作や契約は実装済みの正式仕様ではなく、本 RFC との整合レビューを行う。

UI の都合で Field の意味・型・公開範囲・検索条件を暗黙に変更しない。変更が必要な場合は理由、契約差分、影響範囲を PR に記載する。レビューでは第10節の検証項目に加え、参照整合性・一意性・RLS・API と型の契約、検索インデックスの実行計画や費用、移行前後の照合を確認する。

レビューは原則として読み取り専用の調査と隔離環境での検証から開始する。DB の変更、マイグレーション適用、本番反映は別の明示的な承認と検証を必要とする。レビュー合格を実装・リリースの自動承認とはしない。
