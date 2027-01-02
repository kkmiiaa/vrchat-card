# 開発タスク管理

テストランナー: vitest（ユニット）/ `npx playwright test`（E2E、CI では実行しない）

---

## 次にやること

### 収益化・公開準備（優先度：最高）

X のハッシュタグ・リツイート起点で VRChat ユーザーへのリーチを狙う。
シェアされたカードが X タイムラインで綺麗に見えることと、`/card/vrchat` の既存ユーザー体験が集客・継続率に直結する。

- ✅ **OGP 品質確認・修正** — X でシェアしたときのカード画像・タイトル・説明文を実機確認済み。画像生成バグ修正・動作確認完了（2026-06-05）
- ✅ **`/card/vrchat` ユーザー体験の品質担保** — 計7件のバグ修正・一気通貫テスト完了（2026-06-05）。friendPolicy/background/gallery/interactions→mark-grid1 変換実装、migrateFromOld 新フォーマット破壊バグ修正、DBテンプレート friendPolicy を multi-select→select に修正。未ログイン時の画像（背景・ギャラリー・プロフィール）を base64 リサイズして localStorage 保存→マイグレーション時に引き継ぎ。動作確認完了（2026-06-05）。
- ✅ **マイグレーション時の画像引き継ぎ修正（追加対応）** — friendPolicy を string[] として扱う（select→multi-select）、413エラー修正（gallery.base64をAPI送信前に除外）、ログインリダイレクト前に画像変換が完了しない競合状態を修正（背景・ギャラリー全枚が消える根本原因）。動作確認完了（2026-06-05）。
- ✅ **Stripe 本番キーへの切り替え** — Vercel Production 環境変数に本番キー設定完了。ローカル `.env.local` はテストキーのまま維持（2026-06-05）
- ✅ **CI/CD パイプライン構築** — PR時CI（lint/tsc/vitest）・mainマージ時デプロイ（Supabase migration → Vercel）を GitHub Actions で構築。GitHub Secrets・vercel.json 設定完了（2026-06-05）
- [ ] **develop → main マージ・本番デプロイ** — ベータテスト後に実施

### 次期 Field 中心アーキテクチャ（設計レビュー）

設計仕様: [field-centric-profile-architecture.md](./field-centric-profile-architecture.md)

- ✅ **論理設計の改訂** — 1 プロフィール・複数カード、必須テンプレート、カード単位の回答、Template Field と Community Field の独立、推奨化、3 段階の検索（2027-01-01）
- ✅ **界隈とテンプレートの多重度** — Community : Template = 1 : N。カードの界隈はテンプレートから導出（2027-01-01）
- ✅ **テンプレート作成者の独自項目定義** — Template Field の追加時に標準 Field を選択するか独自 Field を定義できる。内部では Field の意味・型を独立管理（2027-01-01）
- ✅ **独自 Field 推奨化後の管理権限** — 同じ Field ID の意味・型・制約を運営が管理し、Template Field の入力・表示設定は作成者が引き続き管理（2027-01-01）
- ✅ **独自 Field の再利用** — 公開された独自 Field は他作成者も同じ Field ID で採用できる。推奨前の定義編集は元の作成者のみ（2027-01-01）
- ✅ **Community Field の推奨化基準・承認** — 運営が利用実績を確認して手動判断し、元の作成者の承認を得て標準 Field にする。推奨解除後も標準 Field と回答を維持し、自動昇格・自動統合は行わない（2027-01-01）
- [ ] 論理モデルの残論点（界隈設定の承認権限・変更時の扱い、バージョン、項目提案・公開設定・文字列検索の範囲）をレビュー
- [ ] PR #24 の UI とデータ契約を改訂 RFC と照合し、差分を反映
- ✅ [物理 DB 設計レビュー案](./physical-database-design.md) と [参照 DDL](./physical-schema.sql) を作成（2027-01-02）。全テーブル・列・型・キー・制約・索引・RLS・版管理・デザイン・検索・移行方針を具体化
- [ ] 物理設計案を承認し、隔離 DB で DDL・RLS・操作・検索性能を検証。API 契約の実装、既存データの段階移行・リリース条件を確定

### テンプレートバージョニング（優先度：高・フェーズ4 前に完了推奨）

設計仕様: `docs/template-versioning.md`

- [ ] **ステップ1: DB スキーマ変更** — `template_versions` テーブル新設・既存 `templates` レイアウト定義を移行・`cards.template_version_id` 追加・旧 `cards.template_id` 削除
- [ ] **ステップ2: アプリケーション対応** — テンプレート読み込みを `template_version_id` 経由に変更・Admin UI に Publish / Deprecate / Rollback 操作追加・破壊的変更の自動検出（block_pool の dataKey 差分比較）
- [ ] **ステップ3: デザインパターン**（フェーズ4 以降） — `template_design_patterns` テーブル新設・`cards.design_pattern_key` 追加・レンダラー対応・カード編集 UI にパターン選択追加

### フェーズ4 準備（優先度：高）

- ✅ **アバター改変レシピカード作成** — DB 登録・サンプルデータ・説明文・プリセット設定・公開済み（2026-06-03）
- ✅ **既存テンプレートのサンプルデータ設定** — `vrchat-simple` / `vrchat-glass` / `trpg-v1` の `sample_card_data` を管理画面から設定済み（2026-06-14）
- [ ] **新テンプレート作成**（TRPG・VTuber 向け等）— アバター改変カード後に着手
- [ ] **ベータテスト開始**

### 機能追加（優先度：高）

- ✅ **テンプレートごとの「作り方」エリア設定** — `templates.template_config` カラム追加。`howToSteps` / `tweetHashtags` を管理画面から設定可能に。OnboardingBanner・PostTimeline・X投稿テキストに反映（2026-06-04）
- ✅ **テンプレートごとの X ハッシュタグ設定** — 上記と同実装（2026-06-04）

### 検索・探索 UX 向上（優先度：高）

ユーザーが欲しいカードにたどり着きやすくする。集客後の滞在・回遊に直結。

- ✅ **Free プランでの検索・フィルター月3回解放** — `users` テーブルに `free_explore_count` / `free_explore_reset_month` カラム追加（migration 007）。API でカウント管理・超過時 403。UI で残り回数表示・超過時 UpgradeModal。未ログインはログイン誘導（2026-06-14）
- ✅ **検索・フィルター結果検証テスト** — `explore-search.spec.ts` を全面書き直し。基本動作・キーワード検索・性別/言語/年齢フィルター・複合フィルター・Free プラン月3回制限を網羅（TC-26、計29ケース）（2026-06-14）
- [ ] **検索画面の体験向上** — 現状の課題を洗い出し（表示件数・フィルター操作感・カードプレビューの見せ方など）改善案を実装する
  - Free プランでの探索体験が良好かを確認（20件表示・フィルター誘導の自然さ）
  - Pro 誘導が強引でないか確認
  - スマホでの操作感確認

### 計測（優先度：高）

施策の効果を測るために最低限の計測を入れる。ベータテスト前に整備しておく。

- ✅ **アナリティクス導入** — GA4 で全16イベントを計測。`docs/analytics.md` に仕様書。旧メーカー流入（`legacy_maker_visited` / `legacy_maker_migrated`）・Pro ファネル（Measurement Protocol）含む（2026-06-14）

### ソーシャル機能（優先度：中）

- [ ] **通知種別の仕様整理・実装** — 現在の `system_notifications`（管理者発信）に加え、ユーザーアクション起因の通知（いいね・フォロー等）の種別を仕様として定義し実装する
  - 通知種別: `like`（いいねされた）/ `follow`（フォローされた）/ `system`（現行）等
  - `user_notifications` テーブルに `type` / `actor_id` / `target_card_id` 等のカラム追加
  - `NotificationBell` のUI拡張（通知内容・リンク先対応）
- ✅ **いいね数・閲覧数を一覧・プロフィール画面に表示** — 探索一覧（`/c/vrchat`・テンプレート別）のカードサムネイルと `/u/[slug]` プロフィールページのカードに表示。チップ形式（半透明ダーク背景・白テキスト）で実装（2026-06-06）
- [ ] **フォロー機能** — ユーザー間のフォロー/フォロワー関係を実装する
  - `user_follows` テーブル（`follower_id` / `following_id` / `created_at`）の設計・実装
  - プロフィール画面にフォロー/フォロワー数・フォローボタンを追加
  - フォロー中ユーザーの新着カードをフィードまたは通知で受け取れるようにする

### 機能追加（優先度：中）

- ✅ **探索フィルター実装** — `gender`/`env`/`lang`/`friendPolicy` フィルターを `src/app/api/cards/explore/route.ts` に実装。Pro プランのみ有効。E2E 11/11 通過。
- ✅ **`/card/vrchat` 挙動整備** — ログイン済みリダイレクト（V1カードあり→最古へ、なし→`/card/new`）、Xシェアをログイン不要化、nudge を画像保存・Xシェア後に表示。TC-6-E/I E2E 追加・全パス。

### 品質・テスト（優先度：中）

- ✅ **既存テストのカバレッジ調査・修正** — ユニット 717 件全パス確認。4件の実装追従漏れを修正（itemList code フィールド廃止・tagList role=combobox 化・flat border 値更新・compressSampleData async 化対応）（2026-06-04）
- ✅ **`/upgrade` ページ E2E** — `tests/e2e/upgrade.spec.ts` 新規作成。未ログイン・ログイン済み・APIレベル計16ケース（15 passed / 1 skipped）（2026-06-14）
- ✅ **マイグレーション系テスト 43 件修正** — `migrateLegacyCardData` が `'v1'`/`'v2'` を受け付けていなかったバグを修正（`'vrchat-simple'`/`'vrchat-glass'` のエイリアスとして追加）。全73件パス。
- ✅ **自動マイグレーション発動条件のユニットテスト** — 一旦OK
- ✅ **`/card/vrchat` の後方互換性テスト強化** — 一旦OK
- ✅ **auto-save の card_data から background を除外** — `CardEditor.tsx` auto-save で `const { background: _bg, ...cardDataWithoutBg } = values` により除外済み。

### DB・インフラ（優先度：中）

- ✅ **`announcements` テーブル DROP** — テーブルは存在しないことを確認済み
- ✅ **Supabase プロジェクト作り直し** — 完了済み（vaacard プロジェクト、ap-northeast-1）

### バグ修正（優先度：高）

- [ ] **既存の VRChat 自己紹介カードの不具合と作り直し**（2026-12-31 調査。未修正）
  - 対象: develop の `/card/vrchat`。確認した本番 URL（main）はまだ旧アプリで、同じ不具合は develop を出すと既存ユーザーに届く。テンプレート行は `supabase/seed.sql` の内容で確認（本番 DB は未確認）。
  - [ ] ログインせずに背景を変えても、再読み込みで元に戻る。`CardEditor.tsx` はフォームの背景変更を `setBackground` にだけ渡し、localStorage に保存する `values` を更新しない。画像の背景も同じ経路。旧版のデータを引き継いだ人は、旧版の背景に戻り続ける。
  - [ ] 旧版で「✗」にした OK・NG 項目が、カードでは灰色の「✗」、入力欄では「―」になる。新テンプレートの記号は「✕」(U+2715) で、`useCardValues.ts` の `OLD_MARK_MAP` が旧版の「✗」(U+2717) と「◯」を持たない（「◯」は同じ字なので影響なし）。
  - [ ] フレンド申請を多く選ぶと、1 行のまま左右が切れる（5 個で確認）。旧版は折り返す。
  - 旧版本体は読み込みと保存データの表示だけを確認し、操作の一通りは未確認。
- ✅ **`hasEmptyFields` の偽陽性** — `isEmpty` が明示的に定義されているブロックのみチェックする方式に変更。`trustRank: ''`・`gender.display: ''` 等の任意項目による誤検知を解消（2026-06-05）。

### バグ修正（優先度：中）

- ✅ **編集画面スマホプレビューが機能していない** — モーダルに背景ラッパーdivを追加。CardRendererはnoBackground:true固定のため、背景はラッパー側で適用する方式に統一。
- ✅ **エクスポート画像・OGP に背景が含まれない** — `buildCardTemplate` の `noBackground: true` ハードコードを修正（`transparentBackground` にリネーム・prop 透過化）。表示用は `transparentBackground={true}` 明示、エクスポート用は背景ありで描画。`toPng` 2回呼び出しを `useCardExport` に統一し OGP 生成にも適用。Admin の背景枠問題（image の center/cover ずれ）も表示／エクスポート要素の分離で解決（2026-06-05）
- ✅ **スマホ版フォントはみ出し** — 解消済み（2026-06-04）
- ✅ **SNSリンク等のホバー影の範囲がずれている** — `interactiveSurface` フラグを導入し、GenericCardRenderer の surface コンテナにホバークラスを付与。`simpleSns` / `snsWithFriendPolicy` 対応。
- ✅ **ポップアップ系UIの画面外はみ出し** — ColorPicker/IconPicker は下に空きが足りなければ上展開。NotificationBell は `max-w-[calc(100vw-1rem)]` で小画面対応。
- ✅ **スマホ共有画面の傾きUX修正** — タッチ位置による傾きを無効化。iOS 13+ のジャイロ許可を最初のタップ時に自動要求。Android はそのまま動作。

### デザイン（随時）

- ✅ **card/new テンプレート説明文のトンマナ統一** — 全5件を体言止めに統一。アバター改変系2件の説明文を DB 直接更新（2026-06-04）
- ✅ **card/new プレビューのガラス・フォント未反映修正** — `buildCardTemplate.tsx` の `resolvedDefinition` で `fontFamily` と `theme` を `card_config` から優先読み取り、`PreviewCard` に `defaultSurface` を渡すよう修正（2026-06-04）
- ✅ **ローディングUIの絵文字→SVGアイコン化** — ✨絵文字＋上下バウンスを Sparkles SVG アイコン＋`animate-pulse`（色変化）に変更。`CardViewClient` / `CardEditor` 両方に適用（2026-06-05）
- ✅ **「Xで共有」フロー改善** — 公開確認モーダル（「マイページに公開されます」旨）を追加し、保存後にカードページへリダイレクトせず X のシェア画面を直接開くよう変更。`handleShareByUrl` に `onSaved` コールバックを追加してコード共通化（2026-06-05）
- ✅ **既存テンプレートの Web 版レイアウト崩れ修正** — 一旦OK
- [ ] **デザイン修正** — 気になる箇所を随時修正
- ✅ **未完成カードの非公開化** — 一旦OK
- ✅ **テンプレートサンプルデータ入力** — 管理画面（TemplateBuilder）の「サンプルに設定」から設定済み（2026-06-14）
- ✅ **`/` スマホアニメーション** — 一旦OK
- [ ] **`/u/[slug]` 画面カスタマイズ** — 将来的にユーザーごとにマイページの見た目をカスタマイズ可能にする

---

## 確定済み設計方針（変更時は必ず確認）

| 項目 | 決定内容 |
|---|---|
| `friendPolicy` の型 | `string` に統一（単一選択）。V1 定義は `select`、V2 旧変換は string のまま |
| 旧メーカー自動マイグレーション | V1 のみ対象。V2 の `migrateV2CardData` は DB 保存済みカードの変換で別物 |
| 界隈とカードの関係 | `card → template → community_templates` で導出。カード自身は界隈を持たない |
| `/card/vrchat` の実装方針 | テンプレート構造は `v1Definition`（TS・安定）。フォームセクションは DB から取得 |
| SNS リンク | `profile_links` テーブルで統合。`sns_links` は廃止済み |
| `cards.background` | `card_data` から分離した専用カラム。`GenericCardRenderer` は `background` prop のみ有効 |
| `backgroundKey`（テンプレート設定） | `sample_card_data` の後方互換・TemplateBuilder プレビュー用に残存。将来削除可 |
| テンプレート背景モード | `card_config.fixedBackground` で固定背景を管理。カスタムモードはユーザーが `cards.background` に保存 |
| お知らせ表示 | `AnnouncementBanner` 廃止。`NotificationBell`（ヘッダー）+ `system_notifications` テーブルに統一 |
| 次期設計: プロフィールとカード | 1 アカウントに 1 プロフィール、複数カード。各カードは 1 テンプレートを必ず参照する |
| 次期設計: 項目定義・管理 | 型・意味・入力・表現を分離。運営が標準 Field と Community Field、テンプレート作成者が Template / Template Field を管理。標準 Field の採用・独自 Field の定義が可能。Community Field は利用の制限ではない |
| 次期設計: 界隈とテンプレート | Community : Template = 1 : N。各 Template は一つの Community に属し、Card の界隈は Template から導出する。Field は界隈に依存しない |
| 次期設計: 独自 Field の再利用 | 公開された独自 Field は他作成者も同一 Field ID で採用可能。推奨前の定義の編集は元の作成者に限定する |
| 次期設計: 界隈の推奨化 | 人気の Template Field の参照先と同じ Field を Community Field に追加・推奨できる。独自 Field は作成者承認を経て同じ ID の標準 Field とし、定義管理権限は運営へ移す。手動推奨のみ。解除後も標準 Field・回答は維持し、自動統合は行わない |
| 次期設計: 3 段階検索 | 全体は文字列のみ、界隈は Community Field、テンプレートは Template Field による構造化検索を追加 |
| 次期設計: Data Type と Field | 型固有の制約・単位・比較演算・名義／順序・単一／複数選択・対応する入力／表現パターンは Data Type。Field は意味・意味固有の基準単位（number の cm・kg 等）・選択肢 ID と順位。検索単位は Field |
| 次期設計: 入力・Web・カード表示 | Input / Display Component を分離。Template Version の共通セクションと Template Field が入力・Web 表示、Display Block / Layout / Theme がカード版を定義 |
| 次期設計: バージョン | Template / Template Version、Field / Field Version を別テーブル。公開版は原則不変、Card と Template Field の参照版を固定。current_version_id は提供版を指す。Community Field は現在の運営設定と履歴 |
| 次期設計: Layout Engine | 開発者が提供。Template Version が方式とスキーマ版・JSONB 配置を管理。初期は既存方式、将来の自由配置にも Display Block と Field・値・検索を再利用 |
| 次期設計: 保存方針 | 識別・関係・バージョン・検索用値はリレーショナルな制約を重視、可変な配置やコンポーネントの設定は JSONB。Card × Field の型付き値の物理方式は要検証 |

---

## 作業ログ

### 2026-12-29 UI・UX 刷新の試作（`/beta`）

- ✅ Field 中心アーキテクチャ（PR #23）に沿った新 UI を `/beta` に実装（モックデータ・DB 変更なし）
- ✅ 設計: `docs/ui-renewal.md`、データ契約とバックエンド要求: `docs/ui-data-contracts.md`
- [ ] データ契約の差分 D1〜D10 の独立レビュー
- [ ] 物理設計・API 確定後にモックストアを差し替える
- [ ] `/` と公開 URL の切り替え方針を決める
- [ ] 既存の不具合: `npm run lint`（Next 16 で `next lint` が廃止）、テストの型エラー 27 件、ユニットテスト 3 件失敗

### 2026-06-01（続き 5）

#### Vercel Linux ビルド失敗の修正

- `package.json` から `@rolldown/binding-darwin-arm64` の直接依存を削除
- `package-lock.json` でも同依存をルート依存から除去し、`rolldown` 配下の optional dependency として扱われる状態に修正
- macOS 専用バイナリを Linux 本番 install で必須化しないよう整理

### 2026-06-01（続き 4）

#### カードエディタの「マイページに保存」フロー実装

- `saveCard.ts`: `UpdateCardParams` に `ogp_version` を追加
- `page.tsx` → `CardEditorClient` → `CardEditor` に `ogpVersion` prop を伝達
- `handleShareByUrl`: 空フィールド確認モーダル（soft check）追加、保存時に `ogp_version` インクリメント
- `handlePostToX`: `cardId` 未保存時は保存フローへ誘導、保存済み時は `?v=N` 付き URL で X 投稿

#### ヘッダーテストの整備

- `spec-header.spec.ts`: 全ページ×全ログイン状態のボタン存在・不在テストを網羅（TC-1-2-5, TC-1-3-2〜14）
- `HeaderAuth.tsx`: アバターリンクに `aria-label="マイページ"` 追加（アクセシビリティ改善）
- `ProfilePage.tsx`: 設定ボタンに `aria-label="設定"` 追加
- `global-setup.ts`: `TEST_PUBLIC_CARD_ID` / `TEST_PUBLIC_SLUG` に対応する別ユーザーデータを自動生成
- ローカル Supabase スキーマ未適用が原因のテスト全滅を `supabase db reset` で解消

#### SNSブロックのインタラクティブ対応

- `CardRenderContext` に `isInteractive` を追加
- `GenericCardRenderer`: `ctx` に `isInteractive` を設定
- `buildCardTemplate.tsx`: `CardRenderer` の `isInteractive` を `GenericCardRenderer` に渡すよう修正（欠落していた）
- `simpleSns` / `snsWithFriendPolicy` / `sns`: `ctx.isInteractive` が `true` のとき
  - X プラットフォーム → `x.com` リンク
  - その他 → クリップボードコピー + `vaacard:copied` イベント
  - `vaacard-sns-item` クラス付与でホバー時のscale+青い影エフェクトを復元

---

### 2026-06-01（続き 3）

#### 「Xで共有」「画像で保存」「マイページに保存」の導線再設計

**設計方針**
- OGPキャッシュ問題対策として `ogp_version` カラムを追加し、シェアURLを `/card/[id]?v=N` 形式に
- 「マイページに保存」= OGP画像生成 + `image_url` / `ogp_version` 更新の明示的操作
- 「Xで共有」= `image_url` 未保存なら自動でマイページ保存フローを経由してからXへ
- 「画像で保存」= マイページ保存と独立したPNGダウンロード

**実装内容**
- `supabase/migrations/003_add_ogp_version.sql`: `cards.ogp_version int default 0` カラム追加・Supabase に適用済み
- `PATCH /api/cards/[cardId]`: `ogp_version` パラメータ対応追加
- `CardViewClient`: `publishState` 状態機械（null/confirming/saving/done）で保存フローを管理
  - 「マイページに保存」: 空フィールド確認 → OGP画像生成 → PATCH → 完了モーダル（URLコピー + Xシェア）
  - 「Xで共有」: `image_url` あり → `?v=N` 付きURLでX投稿；なし → 自動保存してからX投稿
  - 「画像で保存」: 単純なPNGダウンロード（マイページ保存不要）
- PC ヘッダー・モバイルFAB 両方に「マイページに保存」ボタンを追加

**確定済み設計方針（追記）**
- `ogp_version` はオーナーが「マイページに保存」するたびにインクリメント
- シェアURLの `?v=N` はSNS側OGPキャッシュのバスティング目的（サーバー側はv値を無視して同一OGPを返す）

---

### 2026-06-01（続き 2）

#### FAB UX改善

- 編集画面（FloatingButtons）・閲覧画面（CardViewClient）のFABを「初期展開 → 3秒後に自動折りたたみ」に変更
- 手動タップ時はタイマーをキャンセルし、以降は手動トグルのみに

---

### 2026-06-01（続き）

#### HeaderAuth 認証状態バグ修正・UI整理

- HeaderAuth を `loading / guest / loggedIn` の3状態に整理し「ログイン済みなのにログインボタンが出る」バグを根絶
- `usePathname` を依存に追加しページ遷移後（オンボーディング完了後など）に再取得するよう修正
- `avatar_url` の取得元を `users` テーブルから `profiles`（JOIN）に修正（アバター設定しても反映されなかったバグ）
- displayName/slug が両方空の場合は `?` でなく人物アイコン（SVG）を表示
- slug 未設定ユーザーは `/u/me` へリンク（「ログイン」ボタンを出さない）
- `/u/me` ルート新設（slug あり→`/u/[slug]`、なし→`/onboarding` へリダイレクト）
- LP ヘッダーの独自マイページボタンを `HeaderAuth` に統一
- ProfilePage: 表示名未設定のオーナーに「設定する」バナーを表示
- HeaderAuth テスト: 表示ロジックのユニットテスト7ケースを追加・整備

---

### 2026-06-01

#### UIフィードバック対応（各ページ）

- `/auth/login`: ヘッダーを sticky 化・カード上部バー overflow 修正・説明文短縮・区切り文言変更
- `/onboarding`: IDフィールドの placeholder を日本語化（`your-id` → `あなたのid`）
- `/c/vrchat`: タブに「テンプレートで絞り込む」見出し追加・横スクロール対応・件数表記修正（20件未満は「全N件」）
- `/c/vrchat/[templateId]`: ナビバーのパンくず truncate 強化・件数表記修正・`sample_card_data` 空の場合「サンプル準備中」表示
- `/card/[cardId]`: shimmer（光沢）演出削除・FAB をトグル式に変更（+ボタンで展開）・非オーナー向け「このテンプレートで作る」ボタン追加・モバイルで `deviceorientation` による tilt 対応
- `/card/[cardId]/edit`: `FloatingButtons` をトグル式 FAB に変更・フォーム下部に `pb-24` 追加して FAB 被り解消
- `/u/[slug]`: 編集ボタンをグラデーション化・設定ボタンをアイコンのみに・`fade-up` アニメーション追加
- `/settings` (SettingsModal): ID（スラッグ）変更 UI・アカウント削除機能を追加。`/api/account` エンドポイント新設
- `/upgrade`: スマホで上下 padding 追加（`py-12`）
- ヘッダー `HeaderAuth`: マイページボタンをアバターアイコン（イニシャル丸）に変更してコンパクト化

#### バグ修正

- `card-enter` アニメーション終了後も `forwards` fill-mode が tilt transform を上書きする問題を修正（`entering` → `done` の 2 段階に変更）
- `HeaderAuth`: `username_slug` が null のとき `setUser` をスキップしていたため、ログイン済みでも「ログイン」と表示されていたバグを修正

---

### 2026-05-31（続き 2）

#### announcements 廃止

- `AnnouncementBanner` コンポーネント削除
- `card/[cardId]/edit/page.tsx` の `announcements` DB クエリ削除
- `CardEditorClient` / `CardEditor` / `ProfilePage` / `u/[slug]/page.tsx` の `announcements` prop 削除
- DB テーブル自体は未 DROP（手動対応待ち）

---

### 2026-05-31（続き）

#### TemplateBuilder リファクタ・機能追加

- `TemplateBuilder` を `savedLayouts`（DB）のみで動く形にリファクタ（`v1Definition` / `v2Definition` の admin 依存を削除）
- `fontFamily` を `card_config.fontFamily` に保存するよう修正（保存されていなかったバグ修正）
- `TemplateBuilderClient.handleLabelChange` の `setState updater` 内副作用バグを修正 + 回帰テスト追加
- TemplateBuilder に「サンプルに設定」ボタン追加（`sample_card_data` を UI から設定可能に）
- サンプルデータ保存時に base64 画像を 400px・JPEG 70% に圧縮（1MB 制限対策）
- TemplateBuilder にカスタム背景 / 固定背景の切り替え機能を追加（`card_config.fixedBackground`）

#### データ構造リファクタ

- `cards.background` カラム新設。背景を `card_data` から分離
- `GenericCardRenderer`: `background` prop のみ有効に変更（`backgroundKey` 読み取り廃止）
- 各ページ（CardEditor・CardViewClient・ProfilePage）は `card.background` をコンテナ背景に使用

#### admin コンポーネントページ

- `profileImage` を `complex` カテゴリに追加
- `profileImage` / `gallery` / `simple-sns` / `sns-with-friend-policy` の FormItem 見出しスタイルを統一

---

### 2026-05-31

#### テスト整備（フェーズ3 前提）

- `friendPolicy` を `string` に統一。V1 定義の `multi-select` → `select` に変更
- ユニットテスト 57 ケース追加（legacyCardDataMigration / migrateV1 / templateLayout 等）
- `testcases.md` に TC-9〜24 追記

#### フェーズ3 完了

- ステップ1〜5 完了（`v1.tsx` / `v2.tsx` 削除、DB テンプレートのみで動作）
- `v1Definition.ts` は `/card/vrchat` が意図的に使用するため残存

#### DB 正規化・機能追加

- `profile_links` テーブルへの正規化、`sns_links` / `platform_data` / `template` カラム削除
- 通知システム実装（`system_notifications` / `user_notifications`、`NotificationBell` UI）
- テンプレート選択画面のサンプルカード表示（`sample_card_data` カラム追加）

---

## 2026-12-29 新 UI をカード中心に変更 ✅

- 公開ページと編集プレビューを「カード＋くわしいプロフィール」に変更。
- カードは現行の `GenericCardRenderer` と V1 / V2 定義を使う。テンプレート不要の「おまかせ」も用意。
- 画面幅で縦（スマホ）/ 横（PC・出力）を切り替え、カードの下は載らない項目だけにした。
- カードの下の項目一覧と、くわしいページの編集・Web 用テンプレートを削除（見た目の指摘を受けて）。
- 残り: V1 / V2 に枠がない項目の見せ方は未決定。
- OK・NG と遊ぶ曜日・時間の Field を追加し、V1 / V2 の空欄を解消（モック）。
- V1 / V2 を現行と同じ DB テンプレート行で描くように修正（コード定義だけで描いていて、現行と見た目が違っていた）。
  `buildCardTemplateFromDefinition` は組み立てた定義も返すようにした（追加のみ）。

---

### 2026-12-29

#### develop の既存 CI・テスト失敗の修正（`fix/develop-baseline-checks`）

- **lint**: Next 16 で廃止された `next lint` を `eslint .` に移行。既存違反（108件）は `eslint-suppressions.json` に記録し、新規違反は失敗する。解消したら `npx eslint . --prune-suppressions` で記録を削る。`eslint-config-next` は 15.3.1 のまま（16 への更新は React Compiler 系ルールが増えるため別タスク）
- **tsc（27件）/ vitest（3件）**: すべてテストが古いことが原因。テスト側を修正（型定義の変更への追随、背景が子要素に描画される構造、gallery の `images` は File 用で URL は `urls`）
- **E2E**: ログアウトのテストが全セッションを失効させ、並列実行中の他テストが未ログインになっていた。`/auth/v1/logout` を差し替えて分離
- **Hydration failed**: 相対時刻（「N分前」）がサーバーとクライアントでずれていた。該当要素に `suppressHydrationWarning` を付与（見た目は変更なし）

#### E2E の結果

クリーンなローカル Supabase（migration 000〜007）で全件実行し、**363 成功 / 9 skip / 4 失敗**。4件のうち1件（設定モーダルの読み込み待ち）は高負荷時のタイムアウトで、待ち時間を延ばして解消（該当 spec を3回繰り返して全件成功）。残る失敗は次の3件で、いずれもアプリ側の不具合。

skip のうち explore の無料回数制限テストは、テストユーザーが Pro のため実行されない（要改善）。

#### 原因の分類

- **テストが古い**: `/card/vrchat` 以外の UI 変更への未追随（`/card/new` を待機条件に含む正規表現、小文字のみのカードID、フォームの placeholder 廃止、設定モーダルに `role="dialog"` がない、共有ページの「Xで共有」はボタン・向き切替は「カード / Web」、テンプレートID `v1` → `vrchat-simple` ほか）。共通操作は `tests/e2e/helpers.ts` に集約
- **テスト同士の干渉**: ログアウトによる全セッション失効、蓄積データに依存する件数・下書きバッジの判定、共有テストユーザーの V1 カード
- **環境**: 手元のローカルDBに migration 006・007 が未適用（`supabase migration up` が必要）。`STRIPE_SECRET_KEY` がないと Stripe 系 API が 500 になる（`.env.local` がない環境ではダミー値を渡す）。Docker のディスク満杯
- **アプリの不具合（修正済み）**: Hydration mismatch（相対時刻）、マイページがスマホ幅で 6px 横スクロールする（グリッドの最小幅 380px）

#### 未修正のアプリ不具合（提案）

- [ ] **`/card/vrchat`「Xでシェア」後の保存誘導が出ない** — `docs/spec.md` では促す仕様。6b72c4a の早期 return が原因。直すと旧メーカーの見た目が変わる（E2E 2件が失敗のまま）
- [ ] **ログイン済み・V1カードなしで `/card/vrchat` を開いても `/card/new` に移動しない** — エディタが初期値を localStorage に書いた後で判定するため「データあり」とみなされる。直すと既存ユーザーの導線が変わる（E2E 1件が失敗のまま）
- [ ] **`users.stripe_customer_id` が現行 migration にない** — `supabase/migrations/archive/014` にしかなく、新規環境では設定画面のプラン表示と解約導線が壊れる。追加 migration は main マージ時に本番へ `db push` されるため、本番の列の有無を確認してから追加する
- [ ] **マイページの「✓ 保存しました」が表示されない** — 保存直後に編集モードを閉じるためボタンごと消える

## 2026-12-29 新UIの公開ページを現行の共有ページに合わせる

- ✅ 背景を画面全体に敷き、カードの動きと、項目のクリック・コピーを入れた
- ✅ 動きの処理を `useCardMotion` に切り出し、`/card/[cardId]` と共有
- 残り: スマホではカード上のスワイプでページがスクロールしない（現行と同じ挙動）

## 2026-12-29 公開ページをカードとプロフィールに分ける

- ✅ 方針: カードは見栄えと画像保存用、Web は全項目をレイアウトの枠なしで出す。URL は1本でカードが先
- ✅ `WebProfile` を追加し、切り替え（`?view=profile`）を入れた
- ✅ プロフィールの見た目は、白い一覧ではなくカードの部品をそのまま並べる（カードの雰囲気を変えない）
- ✅ 性別が「-」になる変換の不具合を修正（カードにも影響していた）

## 2026-12-29 Web プロフィールを自動レイアウトにする

- ✅ カードの部品を縮めて流す方式をやめ、大・中・小のマス目にした（見本で合意）
- ✅ 左の欄の固定、行の穴埋め、マスの組み立てのユニットテストを追加
- 未対応: 項目が少ないプロフィールは PC で右側が短くなる
- 未確認: 実機のスマホ

## 2026-12-29 プロフィール（カード一覧）とカードを分ける

- ✅ 決定: プロフィールはカード一覧、カードは1枚1界隈で URL を持つ。カード / Web は1枚の2つの表示
- ✅ 試作の型を `Profile`（1枚分）から `Card` に改名し、`Profile` をその人のページにした。`/beta/u/[slug]` を追加
- ✅ Web 表示を章ごとの行にした（目次つき / 1列）。章は入力画面と同じ。タブで分ける型は不採用
- 未確認: 実機のスマホ

## 2026-12-29 テンプレートがカードの項目を決める

- ✅ 決定: テンプレート＝カードが持つ項目。入力・カード・Web・公開・検索を同じ範囲にする
- ✅ 例のデータを、各テンプレートの項目に合わせて作り直した
- 未決定: V1・V2 に Web だけの項目（ひとこと等）を定義するか。いまは無いので、V1・V2 のカードは一覧にもひとことが出ない

## 2026-12-29 新 UI の縦カードをやめる

- ✅ カードは横長の1種類にした。現行のメーカー（`/card/…`）の縦カードは変えていない
- 「おまかせ」のカードには下地の枠がない（V1・V2 と見た目が揃っていない）

## 2026-12-29 カスタマイズを絞り、テンプレートを増やす

- ✅ 色・書体の変更、項目の並べ替えと表示切り替え、自分のテンプレートの保存をやめた
- ✅ 背景の画像を選べるようにした
- ✅ VRChat のカードは V1 / Glass だけ。「おまかせ」は専用テンプレートがない界隈向け
- 次: テンプレートを増やす（中身は作る前に相談する）
- 確認: Web の並べ方（目次つき / 1列）は利用者の切り替えのまま残した

### 2026-12-30: 新 UI をページごとに評価する

順番: 作成 / 編集（内容・見せ方・公開） / 公開ページ / プロフィール・マイページ / さがす・界隈 / テンプレート / トップ / 運営。1回ごとに「直す・残す・後回し」を決める。

- ✅ **トップ** — 見本カードを敷き詰めた形に作り替えた（詳細は `docs/ui-renewal.md`「トップ」）
- ✅ **作成 / 編集 / 公開ページ / プロフィール・マイページ** — 評価して直した（詳細は `docs/ui-renewal.md`）
- [ ] **残り** — さがす・界隈、運営。テンプレートは単独のページがなく、入力画面で選ぶ


### 2027-01-01: 設計書を、新 UI の評価で決めた内容にそろえる

- ✅ RFC（`field-centric-profile-architecture.md`）に、値はカードが持つ、テンプレートが項目を決めるなどの変更を反映した（§1.1 に一覧）
- ✅ `ui-renewal.md` などの古い記述（Profile が値を持つ、作成や編集の導線、テンプレートのページ）を直した
- [ ] 検索の項目と条件は検討中（WIP）。まだ決めない

### 2027-01-01: 検索画面を3段階にする（develop の #26）

- ✅ さがす画面を、全体（文字だけ）/ 界隈（1つ）/ テンプレートの3段階にした。界隈の複数指定はやめた
- [ ] #26 と新 UI の残りの差: 「おまかせ」は界隈をまたぐ（RFC は Template が1つの界隈に属する）、カードが界隈を直接持つ、界隈なしのカードが作れる、項目ごとの公開設定と Profile の扱い
- ✅ develop を取り込んだ。RFC は develop の版（#26）を採り、このブランチ側の RFC の編集は捨てた。新 UI との差は上の項目と `docs/ui-renewal.md` に残る（2027-01-01）
- ✅ 界隈の中にテンプレートが入る形と、選ぶと項目が変わることが見える画面にした（2027-01-01）
- ✅ 左の線の入れ子はやめ、界隈をタブ、テンプレートをサブタブにした（2027-01-01）
- ✅ テンプレートは選ばなくてもよいので、サブタブをやめて任意で足すしぼり込みにした（2027-01-01）
- ✅ テンプレートは並べず、選ぶ画面（`TemplatePicker`）で指定する形にした（2027-01-01）
- ✅ 界隈のタブと任意のテンプレート指定をやめ、「すべて › 界隈 › テンプレート」を掘り下げて条件を別に出す形にした（2027-01-01）

### 2026-12-31 — `/card/vrchat` の不具合修正

- ✅ ログインせずに背景を変えても再読み込みで元に戻る。`CardEditor.tsx` が背景の変更を localStorage に保存する値へ書き戻すようにした。画像は長辺を抑えた JPEG にして保存する。
- ✅ 旧版で「✗」にした OK・NG が灰色になり、入力欄で未選択になる。読み込み時にテンプレートの記号「✕」へ変換する。
- ✅ フレンド申請を多く選ぶと左右が切れる。`multi-select` の `slash` 表示を区切りの位置で折り返す（このバリアントを使う全テンプレートに適用）。
- ユニットテスト 781 件が成功。`tests/e2e/vrchat-maker.spec.ts` 11 件は、Supabase の代わりに `supabase/seed.sql` のテンプレート行を返すスタブで成功。ローカル Supabase と本番 DB では未確認。
- 旧版本体（main）は操作の一通りを未確認。

### 2027-01-01 — 次期 Field 中心アーキテクチャの設計改訂

- ✅ [設計 RFC](./field-centric-profile-architecture.md) を改訂。複数 Profile・任意 Template・Profile Field Value・独立 Presentation の前案を、1 Profile / 複数 Card / 必須 Template / Card Field Value の構成に変更。
- ✅ 運営による Community Field 推奨化、テンプレート作成者による自由な Field 採用、全体・界隈内・テンプレート検索を明文化。論理図と検証計画を更新。
- 物理 DB・API・実装・本番・課金は変更していない。PR #24 との契約差分と未決事項は後続レビューで確認する。
- ✅ 界隈とテンプレートの多重度を 1 : N とする方針を記録。現行の多対多から移行する際の対応と界隈変更の承認は別途検討。
- ✅ テンプレート作成者は標準 Field の選択に加え、Template Field の追加操作で独自 Field を定義できる方針を記録。推奨後の標準化・管理権限などは後続検討（当時）。
- ✅ 独自 Field が Community Field として推奨される際は、同じ Field ID の定義管理権限を運営に移す方針に合意。Template Field の設定は作成者が引き続き管理する。具体的な承認手順・推奨基準は後続検討（当時）。
- ✅ 推奨前でも公開された独自 Field を他のテンプレート作成者が同じ ID で採用できる方針に合意。公開状態の初期値・停止時の既存参照は後続検討。
- ✅ 運営画面の判断指標（採用テンプレート数・作成者数・カード数・回答率・界隈内カバレッジ等）と手動推奨、作成者承認、標準化・推奨解除後の維持、自動統合の禁止に合意。
- ✅ 界隈の名前の前の絵文字を全画面から外し、`Community.emoji` を削除した（2027-01-01）


### 2027-01-01 — Data Type・デザイン・バージョニングの設計改訂

- ✅ [Field 中心 RFC](./field-centric-profile-architecture.md) と [バージョニング仕様](./template-versioning.md) に今回の合意事項を反映。型と意味、入力と表示、共有セクションとカード配置、版の固定と提供版ポインタ、Layout Engine の責務を明文化。
- ✅ [コンポーネント仕様](./components.md)、[UI データ契約](./ui-data-contracts.md)、[UI 方針](./ui-renewal.md) に現行実装・試作と次期設計の差分を記録。
- [ ] Data Type・比較演算・入力／表示コンポーネントの初期カタログと互換性・選択肢 ID、Field Version の移行規則を確定。
- [ ] Template Version 公開・提供版切り戻し・カードの明示的な新版更新、Layout Engine スキーマ検証・旧描画互換性を設計。
- [ ] Community Field の推奨／検索独立設定・検索参照版、旧版を含む検索条件の提示、公開・検索ポリシーを確定。
- [ ] 選択肢・セクションの物理定義、Card × Field の型付き値の保存・索引・RLS・API を実測検証。旧カード移行と /beta 契約の改修は別 PR で行う。
- [ ] 独立 Design の共有・販売は必要性が生じた時点で再検討。デザインパターンと個別設定の範囲は未確定。
- ドキュメントのみの変更。実装、DB、本番、課金は変更しない。E2E は未実行。実装 PR マージ前には `npx playwright test` を提案する。

### 2027-01-02 — Data Type と Field の基準単位の責務

- ✅ 型固有の単位（percentage の % 等）は Data Type、意味固有の基準単位（number の cm・kg・年等）は Field Version に持たせることに合意。意味固有の単位を定義するために開発者が個別 Data Type を追加する必要はない。
- ✅ Field Version の基準単位変更は保存値の意味・検索互換性に影響するため、既存公開版と回答を暗黙変更せず、明示的な互換・換算規則なしに比較しない。テンプレート固有設定で単位を変更しない。
- ✅ RFC・バージョニング仕様・コンポーネント仕様・UI データ契約の次期設計部分に反映。実装・DB・本番は未変更。
- [ ] 型が許容する単位の具体的な保存・検証仕様、換算が必要になった場合の互換性規則は詳細設計で確定する。
- [ ] 表現コンポーネントの追加適合条件・旧版を含む検索項目の提示方法は後続レビュー（この単位修正では確定しない）。


### 2027-01-02 — 次期の完全な物理テーブル設計（レビュー案）

- ✅ [物理データベース設計](./physical-database-design.md) と [全テーブルの参照 DDL](./physical-schema.sql) を作成。既存 Account を継続し、次期 29 テーブルの全列・データ型・PK/FK・UNIQUE/CHECK・索引・RLS・版固定と管理操作・個別デザイン・検索を定義した。
- 未合意事項は §11 のレビュー案として提示。特に開発者 manifest の物理保持、版内部の子表、旧版互換グループ、デザイン上書き範囲、私的版更新履歴、公開投影と書込経路の採否は未承認。合意済み方針自体は変更していない。
- 静的にテーブル数・FK 参照先の一意制約・Markdown/SQL 区切りと全テーブルの説明を照合。PostgreSQL 実行・本番スキーマ照合・E2E は未実施。実際の migration/DB/実装/本番は変更していない。実装 PR マージ前にローカル `npx playwright test` を提案する。

### 2027-01-02 — 物理テーブル設計のレビュー補足（PR #30）

- ✅ [物理 DB 設計書](./physical-database-design.md) に既存 Account を含む全 30 表の存在理由、統合・省略時の影響、代替案を追記。論理上の責務分離と独立した物理表の選択、機能依存の表を区別した。
- ✅ 関係図を意味・検索・回答、デザイン、所有権・資産・承認・版更新履歴の 3 図に整理し、PR 本文でもレビューできるようにする。物理 DDL・実装・DB は変更していない。採否はレビュー後に確定する。

### 2027-01-02 — 統合物理 ER 図の追加（PR #30）

- ✅ Community Field と Template Field は Field の異なる利用範囲を表す関連テーブルという認識を確認。新規採用と界隈検索への昇格は同じ Field ID を使用する。
- ✅ 全 29 新設表 + 既存 Account の主要 PK/FK とデザイン・版管理を含む統合 ER 図を物理設計書と PR に記載。DDL・実装は変更していない。

- ✅ 同日、カラム・外部キー詳細を省いた全体テーブル関係の Mermaid フローチャートを PR 本文と物理設計書の先頭に追記（レビュー用）。DDL は変更なし。

### 2027-01-02 — Data Type と Component の適合関係を正規化（PR #30）

- ✅ Data Type と Input / Display Component の多対多対応を明示的な `input_component_data_types` / `display_component_data_types` で保持する方針に合意。各版の複合 FK、表示 slot、型ごとの conditions JSONB を定義した。Component 本体の compatibility は媒体・slot 構成のみで、型リストは重複保存しない。
- ✅ 参照 DDL（次期 31 表）、全体図（Account 含め 32 表）、各表の責務と公開 validator、権限・索引を更新。静的に全表と 52 内部 FK 参照先の一意制約を確認。DDL は未適用、PostgreSQL 実行・RLS 実行・E2E は未実施。本番・実装は変更なし。

### 2027-01-03 — Card の版更新と期限付きバックアップ（PR #30）

- ✅ 利用者による既存 Card の明示的な新版適用を想定。利用者向け旧版切り戻し・通常編集の全履歴は提供しない。Card History / Card History Asset はインシデント対応用の期限付き保全として採用。`event_type` で保全対象操作を区別し、初期は `template_upgrade` のみ。
- ✅ 初期保持期間案90日の expires_at、期限検索用索引、通常クライアントの保全表 SELECT 廃止を参照 DDL に反映。期限削除、画像の未参照 GC、Card/Account 削除時の保全消去、復旧時の認可・revision・監査を物理設計に記載。定期ジョブや復旧 API は未実装。実 DB は変更なし。
- ✅ Card Upgrade / Card Upgrade Asset の旧名称を Card History / Card History Asset に統一。適用範囲を `event_type` で明示し、版変更の制約を当該イベントに限定。全体図・ER 図・テーブル責務・参照 DDL・版管理仕様・PR #30 を更新。テーブル数は変更なし。
