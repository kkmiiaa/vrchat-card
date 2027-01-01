# 新 UI の Field・テンプレート構成（2027-01-01 時点）

試作（`/beta`）のモックデータの現状。出どころは `src/beta/data/seed.ts` と `src/beta/card/designs.ts`。本番の DB の構成ではない。
検索の項目と条件は検討中（WIP）なので、ここには載せない。

## 1. 界隈とテンプレート

```mermaid
flowchart LR
  VRC["界隈: VRChat"] --> V1["テンプレート: VRChat V1<br/>21項目"]
  VRC --> V2["テンプレート: VRChat V2<br/>28項目"]
  TRPG["界隈: TRPG"] --> STD["テンプレート: おまかせ<br/>項目を限らない"]
  VT["界隈: VTuber"] --> STD
  NONE["界隈なし"] --> STD
```

## 2. テンプレートと Field

```mermaid
flowchart LR
  V1["VRChat V1"]
  V2["VRChat V2"]

  subgraph BOTH["V1 と V2 の両方（21）"]
    B1["共通<br/>アイコン・名前・自己紹介<br/>使う言語・X・Discord"]
    B2["VRChat 基本<br/>VRChatの名前・性別・プレイ環境<br/>マイクON率・フレンド申請"]
    B3["ステータス<br/>青・緑・黄・赤"]
    B4["OK/NG<br/>触る・近距離・お砂糖<br/>武器・暴言/暴力・下ネタ"]
  end

  subgraph ONLY2["V2 だけ（7）"]
    A1["年代・Trust Rank"]
    A2["活動<br/>遊ぶ曜日<br/>平日の開始・終了<br/>休日の開始・終了"]
  end

  V1 --> BOTH
  V2 --> BOTH
  V2 --> ONLY2
```

V1 と V2 のどちらにも無い共通の Field: ひとこと・活動時間・好きなもの・リンク。

## 3. 界隈と Field（Community Field）

「共通」はどの界隈でも使える Field、ほかは界隈向けの Field。界隈には両方を紐づけられる。

```mermaid
flowchart LR
  subgraph COMMON["共通の Field（11）"]
    C1["アイコン・名前・ひとこと・自己紹介<br/>好きなもの・年代<br/>X・Discord・リンク"]
    LANG["使う言語"]
    ACT["活動時間"]
  end

  subgraph FV["VRChat の Field（21）"]
    FV1["VRChatの名前・性別・プレイ環境<br/>マイクON率・Trust Rank・フレンド申請"]
    FV2["ステータス 4色<br/>OK/NG 6項目<br/>遊ぶ曜日・時刻 4つ"]
  end

  subgraph FT["TRPG の Field（4）"]
    FT1["遊ぶシステム・できる役割<br/>セッション形式・初心者歓迎"]
  end

  subgraph FVT["VTuber の Field（3）"]
    FVT1["配信プラットフォーム<br/>配信ジャンル・コラボ募集中"]
  end

  VRC["界隈: VRChat"] --> FV
  VRC --> LANG
  VRC --> ACT
  TRPG["界隈: TRPG"] --> FT
  TRPG --> LANG
  TRPG --> ACT
  VT["界隈: VTuber"] --> FVT
  VT --> LANG
  VT --> ACT
```

## 4. 図から分かること

- **専用テンプレートがあるのは VRChat だけ。** TRPG と VTuber は「おまかせ」で、入力した項目を自動で並べる。
- **VRChat では、界隈に紐づけた「活動時間」を入力できる欄がない。** V1 と V2 のどちらにも無い（V2 の「遊ぶ曜日・時刻」は別の Field）。
- **ひとこと・好きなもの・リンクは、VRChat のカードでは入力できない。**
