/**
 * 正規化値をカードのブロックが受け取る形に変換する。
 * 分岐はブロックの種類（componentKey）だけで行い、特定の項目には依存しない。
 */
import { getComponent } from '@/blocks/registry'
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
      return { tag: '', display: labels(field, value).join(' / ') }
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

export function toCardValues(
  definition: TemplateDefinition,
  slots: Record<string, SlotSource>,
  fields: Field[],
  values: Record<string, CanonicalValue>,
): BlockValues {
  const byId = new Map(fields.map(f => [f.id, f]))
  const convert = (block: BlockPoolEntry, fieldId: string) => {
    const field = byId.get(fieldId)
    const value = values[fieldId]
    return field && value !== undefined ? toBlockValue(block, field, value) : undefined
  }

  const result: Record<string, unknown> = {}
  for (const block of Object.values(definition.blockPool ?? {})) {
    const source = block.dataKey ? slots[block.dataKey] : undefined
    if (!source || !block.dataKey) continue
    if (typeof source === 'string') {
      const converted = convert(block, source)
      if (converted !== undefined) result[block.dataKey] = converted
      continue
    }
    // 複合ブロック: プロパティごとに値を集める
    const entries = Object.entries(source).flatMap(([prop, fieldId]) => {
      const field = byId.get(fieldId)
      const value = values[fieldId]
      if (!field || value === undefined) return []
      return [[prop, toBlockOption(labels(field, value).join(' / '), block)]] as [string, string][]
    })
    // ブロックが前提にするプロパティは初期値で埋める
    if (entries.length) {
      const defaults = getComponent(block.componentKey)?.defaultValue as object | undefined
      result[block.dataKey] = { ...defaults, ...Object.fromEntries(entries) }
    }
  }
  return result as BlockValues
}
