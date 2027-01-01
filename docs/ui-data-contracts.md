# 新 UI のデータ契約とバックエンド要求

型の正本は [`src/beta/contracts/index.ts`](../src/beta/contracts/index.ts)。
ここに書くのは **論理契約** で、物理スキーマ・API の形式は決めていない。DB / API / 検索 / セキュリティは独立レビューの対象。

## 1. RFC との差分（要レビュー）

この表は #26 で改訂される前の RFC に対して作った。改訂後の RFC（1 Profile / 複数 Card / 必須 Template）との照合は未実施（`docs/tasks.md`）。

[RFC](./field-centric-profile-architecture.md) の論理モデルに対して、UI の実装に必要になった追加・具体化。

| # | 差分 | 理由 | 影響範囲 |
|---|---|---|---|
| D1 | `Field.role`（title / avatar / summary） | 自動レイアウトが `fieldId` を直書きせず名前・画像・ひとことを選ぶため | Field 定義。role ごとに有効な Field は 1 つという制約が必要 |
| D2 | `Field.sensitivity` | 機微項目の公開・検索を既定でオフにする（RFC §7.3） | Field 定義、値の初期化 |
| D3 | `Field.scope`（common / community） | 界隈未選択でも出す項目の指定 | RFC の `scope` の値を具体化 |
| D4 | `CardFieldValue.searchable` | RFC §7.3「表示と検索は別」を値に持たせる。RFC の表は `visibility` のみ | 値の保存、検索投影、認可 |
| D5 | `Answer.state`: answered / declined / unanswered | 0・false・回答しない・未回答の区別。`unanswered` は回答を消しても公開設定を保つため | 値の保存。「未回答＝行なし」にする場合は公開設定の保存先が別途必要 |
| D6 | `Card.communityId`（1枚1界隈、作成後は変えない）と `Card.listed`。RFC の Profile Community（複数所属）は使わない | 知られたくない界隈を別のカードと URL に分けるため | 値と公開設定はカードの単位。RFC の「Profile」にあたる値の持ち主は `Card` |
| D11 | `Profile`（slug / 表示名 / 自己紹介 / リンク）を追加 | その人のカード一覧（現行の `/u/[slug]`） | 公開するカードの選別。非掲載のカードから持ち主をたどれないこと |
| D8 | `Presentation` は項目の配置を持たない（RFC の placement は使わない） | 配置はテンプレートが決め、利用者は変えられない | 利用者ごとの保存は `designId` と背景だけ |
| D9 | `Community.tagline / emoji / color / sampleImage` | 界隈一覧の表示 | Community 定義 |
| D10 | `Presentation` は Card × medium につき 1 件 | 画面を単純にするための UI 側の制限。RFC は複数を許容 | 複数化は契約変更なしで可能 |

章（入力画面と Web 表示で共通。基本 → 界隈 → つながる）の共通項目の並びと名前は現在 `COMMON_SECTIONS`（`src/beta/data/seed.ts`）の固定データ。**運営管理にするなら保存先が必要**。

### カードデザインと枠の対応（追加）

- `Presentation` に `designId`（カードのテンプレート。入力画面で選び、後からも変えられる）と `background`（背景画像）を追加した。利用者ごとのテンプレート（RFC の Template の保存）は持たない。
  理由: 現行のカードデザインを土台として選べるようにするため。値の保存形式・公開・検索には影響しない。
- 固定デザインは「カードの枠（dataKey）← Field」の対応表を持つ（`src/beta/card/designs.ts`）。
  複数の Field を1つの枠にまとめる場合は、プロパティごとに指定する。
- 正規化値からブロックの値への変換は、ブロックの種類だけで決まる（`src/beta/card/values.ts`）。
- バックエンドに必要なもの: テンプレートごとの対応表の保存と、存在しない Field を指せないことの検証。
  既存の `templates` テーブルの定義に対応表を持たせる案があるが、物理設計は未確定。
- モックに追加した Field: `vrchat.user_name`、`vrchat.gender`（sensitive）、`vrchat.status_blue / green / yellow / red`。

### テンプレートが持つ項目

`CardDesign` は `communityId`（使える界隈）、`slots`（枠と Field の対応）、`webOnly`（Web 表示だけの項目）を持つ。
項目の範囲は `slots` と `webOnly` の和。サーバーは公開の投影と検索の両方で、この範囲を適用する。

## 2. 値の規則

| Data Type | 正規化値 | 回答にならないもの | 検索 |
|---|---|---|---|
| shortText / longText | string（`maxLength` まで） | 空白のみ | text（部分一致） |
| number | number（`min`〜`max` に丸める） | 非有限値 | range |
| boolean | boolean | — | equals |
| singleChoice | 選択肢 ID | 未定義の ID | anyOf |
| multiChoice | 選択肢 ID[]（重複なし） | 空配列、未定義の ID | anyOf |
| tags | string[]（`maxItems` まで） | 空配列 | text |
| url | `http(s)://` の文字列 | それ以外のスキーム | なし |
| handle | 先頭 `@` を除いた文字列 | 空 | なし |
| image | data URL（モック） / https URL | — | なし |

UI の検証は補助であり、**サーバーは同じ規則を必ず再検証する**。

## 3. 公開・検索の規則

公開の規則と検索の3段階（RFC §7）は決定。一致の方式と並べ替えは試作の動きで、確定ではない。

| 条件 | ページ・画像 | 検索の一致 |
|---|---|---|
| Card が draft | 出ない | しない |
| 値の項目がテンプレートに無い | 出ない（値は保存したまま） | しない |
| `listed` が false | URL を知っていれば出る。プロフィールページには出ない | しない |
| 値が private | 出ない | しない（`searchable` は false に固定） |
| 値が public, searchable=false | 出る | しない |
| 値が public, searchable=true, ブロック hidden | 出ない | **する** |

- 他人に返してよい形は `PublicCard`。非公開の値・`internalName`・`accountId` を含めない。
- モックは全データがブラウザにあるため、**この分離は画面上の挙動確認でしかない**。実装ではサーバー側で投影と認可を行う。
- `SearchQuery` は `communityId`（null は全体）と `templateId` を1つずつ持つ。
- 提示する条件: 全体はなし。界隈は Community Field の検索項目。テンプレートはそのテンプレートが持つ項目。提示していない項目の条件は、サーバーも無視する。
- 検索条件は AND。同一 Card 内で評価する。
- キーワードは handle と、`searchable` な値（選択肢は表示名）が対象。
- 並びは `updatedAt` の降順（暫定）。

## 4. バックエンドに要求する機能

モックの操作は `src/beta/store/store.tsx` に集約しており、置き換え対象はここ。

| 領域 | 操作 | 必要な保証 |
|---|---|---|
| カタログ | Field / Community / CommunityField の取得 | 公開読み取り。キャッシュ可 |
| Profile | 表示名・自己紹介・リンクの取得と更新、公開ページ（slug → 掲載カード） | 所有者のみ更新。非掲載・下書きのカードを返さない。同じアカウントのカード同士を外から結び付けられないこと |
| Card | 自分の一覧・作成・複製・削除・更新 | 所有者のみ。`handle` の一意性と予約語 |
| 値 | 回答の保存・消去、visibility / searchable の変更 | 型検証、`fieldVersion` の記録、競合検出（複数端末の自動保存） |
| 公開 | draft ⇔ published、掲載（`listed`）の変更 | 停止・削除時に検索投影・キャッシュ・OGP を失効 |
| 公開ページ | handle → PublicCard + カードの Presentation | 非公開は 404。**存在の有無を推測させない**。SSR と OGP メタデータ |
| 表示構成 | Presentation の保存（テンプレート、背景） | 所有者のみ。背景画像は形式・サイズを検査し、任意の URL は受け付けない |
| 検索 | `SearchQuery` → `SearchResult` | ページング（契約に未定義・要追加）、レート制限、件数からの推測防止 |
| 画像 | アイコンのアップロード | 形式・サイズ検査、EXIF 除去、削除時の回収 |
| 運営 | Field / Community の登録・変更・廃止 | 管理者認可、監査ログ、`key` / `dataType` の不変性、選択肢 ID の不変性、互換性のない変更の拒否 |
| 指標 | 項目の入力率・検索可能率 | 集計値のみ。少人数の界隈で個人が特定されないようにする |

### セキュリティ上の注意

- `Theme.background` などは CSS 文字列。ユーザーが任意の値を保存できると `url()` で外部通信を起こせるため、サーバーで許可リスト検証が必要。
- リンクは `http(s)` のみ。
- ハンドル（X / Discord）は本人確認していない文字列。

## 5. 未定義のまま残したもの

- ページング、並び替え、通報・ブロック
- Field の版が上がったときの値の移行
- アカウントと複数 Card の関連を外部から隠す要件の範囲
- 公開 URL の正式な体系（`/beta/p/[handle]` と `/beta/u/[slug]` は試作用。既存の `/card/…`・`/u/[slug]` への対応付けは要決定）
- handle 変更時の旧 URL の扱い

## Field.linkTemplate

任意。値を開く先の URL で、`{value}` を入力値に置き換える（例: X）。未指定の `handle` はクリックでコピーする。

2026-12-30: 画面からは項目ごとの公開・検索の切り替えと URL の設定を外した。`CardFieldValue.visibility` / `searchable` は契約に残すが、新しい回答は常に公開で始まる。`handle` は自動で付く。
公開の範囲は画面では1つの選択にし、`status` と `listed` の組で保存する（非公開=draft、URL を知っている人だけ=published かつ listed=false、みんなに公開=published かつ listed=true）。
