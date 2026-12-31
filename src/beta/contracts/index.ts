/**
 * 新 UI のデータ契約。
 * 物理 DB のスキーマではなく、UI がバックエンドに期待する論理的な形を表す。
 * docs/ui-data-contracts.md と対応させること。
 */

// ─── Data Type ───────────────────────────────────────────────────────────────

export type DataTypeKey =
  | 'shortText'
  | 'longText'
  | 'number'
  | 'boolean'
  | 'singleChoice'
  | 'multiChoice'
  | 'tags'
  | 'url'
  | 'handle'
  | 'image'

/** Data Type ごとの正規化値 */
export type CanonicalValue = string | number | boolean | string[]

// ─── Field（意味） ───────────────────────────────────────────────────────────

export type OptionDef = {
  /** 安定 ID。ラベルを変えても変えない */
  id: string
  label: string
}

export type FieldConstraints = {
  min?: number
  max?: number
  step?: number
  maxLength?: number
  maxItems?: number
}

/** 型に応じた検索の意味 */
export type SearchPolicy =
  | 'none'
  | 'text' // 部分一致
  | 'equals' // 真偽値の一致
  | 'anyOf' // 選んだ値のいずれかを含む
  | 'range' // 数値の下限・上限

/** 自動レイアウトが参照する表示上の役割。特定の fieldId に依存しないために持つ */
export type FieldRole = 'title' | 'avatar' | 'summary' | null

export type Field = {
  id: string
  /** 安定した識別キー（例: vrchat.mic_on_rate） */
  key: string
  version: number
  label: string
  description?: string
  dataType: DataTypeKey
  unit?: string
  /** 値を開く先。`{value}` を入力値に置き換える。未指定の handle はコピーする */
  linkTemplate?: string
  /** 値の前に出すアイコン画像。未指定は項目名を出す */
  icon?: string
  options?: OptionDef[]
  constraints?: FieldConstraints
  defaultInput: string
  defaultRenderer: string
  searchPolicy: SearchPolicy
  /** sensitive は公開・検索を既定で許可しない */
  sensitivity: 'normal' | 'sensitive'
  /** common はすべてのプロフィールのフォームに出る */
  scope: 'common' | 'community'
  role: FieldRole
  lifecycle: 'active' | 'deprecated'
}

// ─── Community ───────────────────────────────────────────────────────────────

export type Community = {
  id: string
  slug: string
  label: string
  tagline: string
  /** 運営が用意する見本カードの画像。無ければ絵文字だけで出す */
  sampleImage?: string
  emoji: string
  color: string
  lifecycle: 'active' | 'deprecated'
}

export type CommunityField = {
  communityId: string
  fieldId: string
  recommendation: 'recommended' | 'optional'
  /** フォーム内の順序 */
  priority: number
  /** null は検索条件に出さない */
  filterOrder: number | null
}

export type Catalog = {
  fields: Field[]
  communities: Community[]
  communityFields: CommunityField[]
}

// ─── Card ─────────────────────────────────────────────────────────────────

export type Visibility = 'public' | 'private'

/**
 * 「回答しない」は未回答・0・false と区別する。
 * 'unanswered' は回答を消した状態。公開設定を失わないためにエントリを残す。
 */
export type Answer =
  | { state: 'answered'; value: CanonicalValue }
  | { state: 'declined' }
  | { state: 'unanswered' }

export type CardFieldValue = {
  fieldId: string
  fieldVersion: number
  answer: Answer
  visibility: Visibility
  /** 検索条件に使ってよいか。非公開なら常に無効 */
  searchable: boolean
  updatedAt: string
}

/** その人のページ。持っているカードの一覧になる */
export type Profile = {
  accountId: string
  /** 公開 URL（/beta/u/…）の識別子 */
  slug: string
  displayName: string
  /** 未設定なら表示名の1文字目を出す */
  avatarUrl?: string
  bio: string
  links: string[]
}

export type Card = {
  id: string
  accountId: string
  /** 公開 URL の識別子 */
  handle: string
  /** 本人だけが見る管理名（例: 「VRChat用」） */
  internalName: string
  status: 'draft' | 'published'
  /** 1枚のカードは1つの界隈のもの。作成後は変えない */
  communityId: string | null
  /** プロフィールページと検索に載せるか。false は URL を知っている人だけが見る */
  listed: boolean
  values: Record<string, CardFieldValue>
  createdAt: string
  updatedAt: string
}

// ─── Presentation ─────────────────────────────────────────────────

export type Medium = 'web' | 'card'

export type Theme = {
  id: string
  label: string
  background: string
  surface: string
  text: string
  subText: string
  accent: string
  radius: number
  font: 'sans' | 'rounded' | 'serif' | 'mono'
}

/** 現行のカードの背景と同じ形。画像は URL かデータ URL */
export type Background = {
  type: 'color' | 'gradient' | 'image'
  /** color: 色, gradient: [開始, 終了], image: URL */
  value: string | [string, string]
}

export type Presentation = {
  id: string
  cardId: string
  medium: Medium
  theme: Theme
  /** カードの土台となるデザイン。未指定は自動で組み立てる「おまかせ」 */
  designId?: string
  /** 単色・グラデーション・画像。未指定はデザインの初期背景 */
  background?: Background
}

// ─── 公開投影 ────────────────────────────────────────────────────────────────

/** 他人に渡してよい情報だけを持つ形。非公開の値はそもそも含めない */
export type PublicCard = {
  id: string
  handle: string
  communityId: string | null
  listed: boolean
  /** 表示してよい値（公開かつ回答あり） */
  values: Record<string, CanonicalValue>
  /** 検索に使ってよい fieldId */
  searchableFieldIds: string[]
  updatedAt: string
}

// ─── 検索 ────────────────────────────────────────────────────────────────────

export type SearchCondition =
  | { fieldId: string; op: 'text'; value: string }
  | { fieldId: string; op: 'equals'; value: boolean }
  | { fieldId: string; op: 'anyOf'; value: string[] }
  | { fieldId: string; op: 'range'; min?: number; max?: number }

export type SearchQuery = {
  keyword: string
  /** null は全体検索。文字列だけで探す */
  communityId: string | null
  /** 界隈の中でテンプレートを1つに絞る */
  templateId: string | null
  /** すべて満たす（AND）。指定した範囲で提示できる項目だけが効く */
  conditions: SearchCondition[]
}

export type SearchResult = {
  cards: PublicCard[]
  total: number
}
