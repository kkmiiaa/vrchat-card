# UI・UX 刷新（新 UI `/beta`）

[Field 中心アーキテクチャ](./field-centric-profile-architecture.md) を前提にした、情報設計・画面遷移・デザインシステムの提案と実装方針。
データ契約とバックエンド要求は [ui-data-contracts.md](./ui-data-contracts.md)。

## 1. 方針

**「ひとつのプロフィールを、何通りにも見せる」。**
リンク集ではなく構造化されたプロフィールが中心で、Web ページと画像カードはその「見せ方」。
利用者に伝える言葉は次の 3 つに固定し、編集画面のモードもこれに対応させる。

| 利用者の言葉 | 変わるもの | 変わらないもの | 契約上の実体 |
|---|---|---|---|
| **内容** | 入力した値 | — | Profile / Profile Field Value |
| **見せ方** | 色・順番・表現・表示する項目 | 値・公開範囲・検索結果 | Presentation |
| **公開** | 誰が見られるか・検索に使えるか | 値・見た目 | 公開状態 / visibility / searchable |

## 2. 共存の方針

- 新 UI は **`/beta` 配下に隔離**する。`/`・`/card/*`・`/u/*`・`/c/*` は変更しない。
  - 新 UI はモックデータで動くため、`/` を差し替えるとマージ時点で実利用者にモック機能が露出する。差し替えはバックエンド接続後に別途判断する。
- Vercel の本番環境（`VERCEL_ENV=production`）では `/beta` は 404。`NEXT_PUBLIC_ENABLE_BETA_UI=1` で明示的に有効化できる。
- 新 UI は Supabase を読み書きしない。保存先はブラウザの localStorage（キー `vaacard.beta.v1`）。
  - 旧メーカーの localStorage キーには触れない。

## 3. 情報設計

```
/beta                         トップ（作る・見る・探すの入口）
/beta/create                  作成（名前 → 界隈〔任意〕）
/beta/edit/[profileId]        編集  ?tab=content | design | publish
/beta/p/[handle]              Web プロフィール公開ページ
/beta/me                      マイページ（複数プロフィール管理）
/beta/communities             界隈一覧
/beta/communities/[slug]      界隈ページ（界隈内検索）
/beta/search                  全体検索・界隈横断検索
/beta/templates               テンプレートの選択・管理
/beta/admin                   運営: Field カタログ
/beta/admin/communities       運営: 界隈と Community Field
```

モバイルは下部タブ（ホーム / さがす / 作る / 界隈 / マイ）、デスクトップは上部ナビ。編集画面は下部タブを隠し、編集に集中させる。

## 4. 主要フロー

```mermaid
flowchart LR
  Top["/beta"] --> Create["名前を入れる"]
  Create --> Com["界隈を選ぶ（スキップ可）"]
  Com --> Content["内容: 推奨項目を入力"]
  Content --> Design["見せ方: テーマ・順番・表現・画像カード"]
  Content --> Publish["公開: 公開/検索の確認"]
  Design --> Publish
  Publish --> Page["/beta/p/handle を共有"]
  Page -->|参考に作る| Create
  Search["検索・界隈"] --> Page
```

- テンプレートは**必須ではない**。作成直後から自動レイアウトのプレビューが出る。
- 回答はすべて任意。「未回答」「回答しない」「0」「いいえ」は区別する。
- 界隈を外しても入力済みの値は消えず、「ほかの入力済み項目」に残る。
- テンプレート適用は見た目のコピー。値は変わらず、テンプレートに無い項目も Web ページでは末尾に表示する。
- 画像カードは固定サイズ。収まらない場合は**切り捨てず**に警告し、表示項目を減らすよう案内する。

## 5. デザインシステム

定義: `src/beta/ui/beta.css`（`.vc-root` 配下にスコープし、既存画面に影響させない）。

- **配色と雰囲気は現行の vaacard を引き継ぐ。** 白地、ブランド色 `#00AADB` 〜ミント `#00C9B8` のグラデーション、淡い水色の枠線、丸い形、トップの浮遊装飾。当初の紙色＋墨色の案は、現行より見劣りするため採用しない（2026-12-29 運営判断）。
- 水色の文字と、グラデーション上の白文字はコントラストが約 2.7:1。本文や説明文には使わず、ボタン・見出し・ラベルに限る。
- **テーマ**はプロフィール専用のトークン（背景・面・文字・弱い文字・アクセント・角丸・書体）。外枠の色とは独立。
- タップ領域は最小 44px。入力欄の文字は 16px（iOS の自動ズーム回避）。
- 状態は色だけで伝えず、文言を併記する（公開中 / 下書き、公開 / 非公開）。
- ブレークポイント: 〜899px は 1 カラム＋プレビュー切替、900px〜 は編集＋常時プレビュー。

## 6. 実装構成

| 場所 | 内容 |
|---|---|
| `src/beta/contracts/` | 型付きデータ契約 |
| `src/beta/data/seed.ts` | モックの Field・界隈・テンプレート・プロフィール |
| `src/beta/domain/` | フォーム生成・公開投影・検索・表示構成（React 非依存） |
| `src/beta/store/` | モックリポジトリ（localStorage） |
| `src/beta/inputs/` | Input Component レジストリ |
| `src/beta/renderers/` | Renderer レジストリ |
| `src/beta/ui/` | デザインシステムと共通部品 |
| `src/app/beta/` | 画面 |

`fieldId` ごとの分岐は書かない。表示上の役割（名前・画像・ひとこと）は Field の `role` で表す。

## 7. この段階でやらないこと

認証・DB・API 接続、旧カードの移行、課金、通知・いいね、テンプレートの公開共有、項目のユーザー提案。
