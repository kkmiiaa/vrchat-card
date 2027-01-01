/**
 * 正規化値をカードのブロックが受け取る形に変換する。
 * 分岐はブロックの種類（componentKey）だけで行い、特定の項目には依存しない。
 */
import { getComponent } from '@/blocks/registry'
import { DEFAULT_MARKS } from '@/blocks/markListShared'
import type { BlockValues, BlockPoolEntry, TemplateDefinition } from '@/blocks/types'
import type { CanonicalValue, Field } from '../contracts'
import { formatValue } from '../domain/values'
import type { SlotSource } from './designs'

type Option = { value: string; label: string }

const labels = (field: Field, value: CanonicalValue): string[] =>
  Array.isArray(value)
    ? value.map(v => field.options?.find(o => o.id === v)?.label ?? v)
    : [formatValue(field, value)]

/** ブロック側に同じラベルの選択肢があればその値を、なければラベルをそのまま使う */
function toBlockOption(label: string, block: BlockPoolEntry): string {
  const options = (block.blockConfig?.options ?? block.blockConfig?.policies ?? []) as Option[]
  return options.find(o => o.label.toLowerCase() === label.toLowerCase())?.value ?? label
}

export function toBlockValue(block: BlockPoolEntry, field: Field, value: CanonicalValue): unknown {
  switch (block.componentKey) {
    case 'profileImage':
      return { url: String(value), base64: null }
    case 'gauge':
      return Number(value)
    case 'language':
      return { preset: labels(field, value), custom: [] }
    case 'gender':
      // ブロックは tag が空だと未設定扱いにするので、選んだ値を入れる
      return { tag: String(value), display: labels(field, value).join(' / ') }
    case 'age':
      return { searchTag: '', display: labels(field, value).join(' / ') }
    case 'multi-select':
      return labels(field, value).map(l => toBlockOption(l, block))
    case 'select':
      return toBlockOption(labels(field, value)[0] ?? '', block)
    case 'tagList':
      return labels(field, value)
    default:
      return labels(field, value).join(' / ')
  }
}

type Part = { prop: string; field: Field; value: CanonicalValue }

const textParts = (parts: Part[], block: BlockPoolEntry) =>
  Object.fromEntries(parts.map(p => [p.prop, toBlockOption(labels(p.field, p.value).join(' / '), block)]))

/** 印はブロックごとに字が違う（✕ と ✗ など）ので、選択肢の順番でブロック側の印に揃える */
function toMarkSymbol(part: Part, block: BlockPoolEntry) {
  const defs = (block.blockConfig?.marks ?? DEFAULT_MARKS) as { symbol: string }[]
  const index = part.field.options?.findIndex(o => o.id === part.value) ?? -1
  return defs[index]?.symbol ?? labels(part.field, part.value)[0] ?? ''
}

/** 印の一覧: 項目名がブロックの固定項目にあればその位置へ、なければ追加項目にする */
function toMarks(parts: Part[], block: BlockPoolEntry) {
  const fixed = ((block.blockConfig?.items ?? []) as { label: string }[]).map(i => i.label)
  const marked = parts.map(p => ({ label: p.prop, mark: toMarkSymbol(p, block) }))
  return {
    marks: Object.fromEntries(marked.filter(m => fixed.includes(m.label)).map(m => [fixed.indexOf(m.label), m.mark])),
    custom: marked.filter(m => !fixed.includes(m.label)),
  }
}

/** 曜日は選択肢の並び順で真偽値の配列にする */
function toActivity(parts: Part[], block: BlockPoolEntry) {
  const days = parts.find(p => p.prop === 'days')
  const times: Record<string, string> = textParts(parts.filter(p => p !== days), block)
  // ブロックは開始時刻がないと行を出さないので、終了だけ入力された場合も表示できるようにする
  for (const span of ['weekday', 'holiday']) {
    if (times[`${span}End`] && !times[`${span}Start`]) times[`${span}Start`] = '？'
  }
  return {
    ...times,
    days: days?.field.options?.map(o => (days.value as string[]).includes(o.id)) ?? [],
  }
}

/** 複数の Field を1つの値にまとめるブロック。ここにない種類は、プロパティごとの文字列にする */
const COMPOSITES: Record<string, (parts: Part[], block: BlockPoolEntry) => object> = {
  'mark-grid': toMarks,
  'mark-list': toMarks,
  activity: toActivity,
}

export function toCardValues(
  definition: TemplateDefinition,
  slots: Record<string, SlotSource>,
  fields: Field[],
  values: Record<string, CanonicalValue>,
): BlockValues {
  const byId = new Map(fields.map(f => [f.id, f]))
  const partsOf = (source: Record<string, string>): Part[] =>
    Object.entries(source).flatMap(([prop, fieldId]) => {
      const field = byId.get(fieldId)
      const value = values[fieldId]
      return field && value !== undefined ? [{ prop, field, value }] : []
    })

  const result: Record<string, unknown> = {}
  for (const block of Object.values(definition.blockPool ?? {})) {
    const source = block.dataKey ? slots[block.dataKey] : undefined
    if (!source || !block.dataKey) continue
    if (typeof source === 'string') {
      const [part] = partsOf({ value: source })
      if (part) result[block.dataKey] = toBlockValue(block, part.field, part.value)
      continue
    }
    const parts = partsOf(source)
    if (!parts.length) continue
    const compose = COMPOSITES[block.componentKey] ?? textParts
    // ブロックが前提にするプロパティは初期値で埋める
    const defaults = getComponent(block.componentKey)?.defaultValue as object | undefined
    result[block.dataKey] = { ...defaults, ...compose(parts, block) }
  }
  return result as BlockValues
}
