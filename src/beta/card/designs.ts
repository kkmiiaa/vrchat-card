/**
 * カードデザインの一覧。
 * 現行のカード定義をそのまま使い、「カードの枠 ← Field」の対応だけをデータとして持つ。
 */
import type { LayoutNode, SurfaceVariant, TemplateDefinition } from '@/blocks/types'
import { cardV1Definition } from '@/templates/v1Definition'
import { buildCardTemplateFromDefinition } from '@/lib/buildCardTemplate'
import type { TemplateLayoutRow } from '@/lib/templateLayout'
import templateRows from './templateRows.json'

/** 枠に入れる Field。複数の値を1つの枠にまとめるブロックは、プロパティごとに指定する */
export type SlotSource = string | Record<string, string>

export type CardDesign = {
  id: string
  label: string
  description: string
  /** 使える界隈。null はどの界隈でも使える */
  communityId: string | null
  /** カードには置かず、Web 表示にだけ出す項目 */
  webOnly?: string[]
  /** null は入力済みの項目から自動で組み立てる */
  definition: TemplateDefinition | null
  /** 枠の既定の見た目（テンプレート行の設定） */
  defaultSurface?: SurfaceVariant
  slots: Record<string, SlotSource>
}

export const STANDARD_DESIGN_ID = 'standard'

const STATUS = { blue: 'f-vrc-status-blue', green: 'f-vrc-status-green', yellow: 'f-vrc-status-yellow', red: 'f-vrc-status-red' }

const OK_NG = { '触る': 'f-vrc-ok-touch', '近距離': 'f-vrc-ok-near', 'お砂糖': 'f-vrc-ok-sugar', '武器': 'f-vrc-ok-weapon', '暴言/暴力': 'f-vrc-ok-violence', '下ネタ': 'f-vrc-ok-adult' }
const ACTIVITY = { days: 'f-vrc-days', weekdayStart: 'f-vrc-weekday-start', weekdayEnd: 'f-vrc-weekday-end', holidayStart: 'f-vrc-holiday-start', holidayEnd: 'f-vrc-holiday-end' }

/**
 * 現行と同じく、DB のテンプレート行を優先して組み立てる。
 * 行は supabase/seed.sql から書き出したもの。接続後はバックエンドから受け取る。
 */
function productionDesign(rowId: keyof typeof templateRows, fallback: TemplateDefinition | null) {
  const { definition, defaultSurface } = buildCardTemplateFromDefinition(fallback, templateRows[rowId] as unknown as TemplateLayoutRow)
  return { definition, defaultSurface }
}

export const CARD_DESIGNS: CardDesign[] = [
  {
    id: STANDARD_DESIGN_ID,
    label: 'おまかせ',
    description: '界隈の項目をすべて使い、自動で組み立てる。どの界隈でも使えます',
    communityId: null,
    definition: null,
    slots: {},
  },
  {
    id: 'vrchat-v1',
    label: 'VRChat V1',
    description: 'いまの V1 カード',
    communityId: 'c-vrchat',
    ...productionDesign('vrchat-simple', cardV1Definition),
    slots: {
      profileImage: 'f-avatar', name: 'f-name', selfIntro: 'f-about', gender: 'f-vrc-gender',
      language: 'f-language', micOnRate: 'f-vrc-mic', playEnv: 'f-vrc-env',
      vrchat: 'f-vrc-id', x: 'f-x', discord: 'f-discord', friendPolicy: 'f-vrc-friend', status: STATUS,
      // 横は mark-grid1、縦は interactions の枠
      'mark-grid1': OK_NG, interactions: OK_NG,
    },
  },
  {
    id: 'vrchat-v2',
    label: 'VRChat V2',
    description: 'いまの Glass カード',
    communityId: 'c-vrchat',
    ...productionDesign('vrchat-glass', null),
    slots: {
      profileImage: 'f-avatar', name: 'f-name', selfIntro: 'f-about', gender: 'f-vrc-gender',
      age: 'f-age', language: 'f-language', gauge1: 'f-vrc-mic', playEnv: 'f-vrc-env',
      trustRank: 'f-vrc-trust', x: 'f-x', discord: 'f-discord', status: STATUS,
      'sns-with-friend-policy1': { id: 'f-vrc-id', friendPolicy: 'f-vrc-friend' },
      interactions: OK_NG, activity: ACTIVITY,
    },
  },
]

export const designById = (id: string | undefined): CardDesign =>
  CARD_DESIGNS.find(d => d.id === id) ?? CARD_DESIGNS[0]

export const slotFieldIds = (design: CardDesign): string[] =>
  Object.values(design.slots).flatMap(source => (typeof source === 'string' ? [source] : Object.values(source)))

/**
 * テンプレートが持つ項目。入力・カード・Web 表示・公開・検索はこの範囲だけを扱う。
 * null は範囲を限らない（おまかせ）。
 */
export const designItems = (design: CardDesign): ReadonlySet<string> | null =>
  design.definition ? new Set([...slotFieldIds(design), ...(design.webOnly ?? [])]) : null

export const designsFor = (communityId: string | null): CardDesign[] =>
  CARD_DESIGNS.filter(d => d.communityId === null || d.communityId === communityId)

export const CARD_BACKGROUNDS = [1, 2, 3, 4, 5].map(n => `/backgrounds/bg_${n}.webp`)

/** 指定した向きのレイアウトに実際に置かれている Field。縦と横で枠の数が違う */
export function placedFieldIds(
  definition: TemplateDefinition,
  slots: Record<string, SlotSource>,
  orientation: 'landscape' | 'portrait',
): Set<string> {
  const placed = new Set<string>()
  const walk = (node: LayoutNode) => {
    if ('children' in node) return node.children.forEach(walk)
    const dataKey = node.type === 'ref' ? definition.blockPool?.[node.blockId]?.dataKey : node.dataKey
    const source = dataKey ? slots[dataKey] : undefined
    if (source) (typeof source === 'string' ? [source] : Object.values(source)).forEach(id => placed.add(id))
  }
  walk(definition[orientation === 'landscape' ? 'card' : 'web'].layout)
  return placed
}
