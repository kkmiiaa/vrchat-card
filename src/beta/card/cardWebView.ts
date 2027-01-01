/**
 * カードの Web 表示の中身を組み立てる。章は入力画面と同じ（`buildForm`）で、名前と順番が揃う。
 */
import type { LayoutNode } from '@/blocks/types'
import type { CanonicalValue, Card, Catalog, Field } from '../contracts'
import { COMMON_SECTIONS } from '../data/seed'
import { buildForm } from '../domain/form'
import { CARD_DESIGNS, designById, designItems } from './designs'

export type RowPart = { prop: string; field: Field; value: CanonicalValue }

/** まとめて1行に描くブロックの種類 */
export type CompositeKind = 'status' | 'marks' | 'activity'

const COMPOSITE_KINDS: Record<string, CompositeKind> = {
  'color-status': 'status',
  'mark-grid': 'marks',
  'mark-list': 'marks',
  activity: 'activity',
}

export type Row = { key: string; label: string } & (
  | { kind: 'field'; field: Field; value: CanonicalValue }
  | { kind: CompositeKind; parts: RowPart[] }
)

export type Chapter = { label: string; rows: Row[] }

type CompositeBlock = { kind: CompositeKind; dataKey: string; label?: string; slot: Record<string, string> }

/** デザインのまとめ枠と対応する項目。選んでいるデザインを優先する */
function compositeBlocks(designId: string | undefined): CompositeBlock[] {
  const current = designById(designId)
  return [current, ...CARD_DESIGNS.filter(d => d.id !== current.id)].flatMap(design => {
    const definition = design.definition
    if (!definition) return []
    const walk = (node: LayoutNode): CompositeBlock[] => {
      if ('children' in node) return node.children.flatMap(walk)
      if (node.type !== 'ref') return []
      const entry = definition.blockPool?.[node.blockId]
      const kind = entry && COMPOSITE_KINDS[entry.componentKey]
      const slot = entry?.dataKey ? design.slots[entry.dataKey] : undefined
      if (!kind || !entry?.dataKey || !slot || typeof slot === 'string') return []
      const label = node.label ?? entry.label
      return [{ kind, dataKey: entry.dataKey, slot, label: typeof label === 'string' ? label : undefined }]
    }
    return [...walk(definition.web.layout), ...walk(definition.card.layout)]
  })
}

export function buildWebView(
  catalog: Catalog,
  values: Record<string, CanonicalValue>,
  communityId: string | null,
  designId: string | undefined,
) {
  const roleField = (role: Field['role']) => catalog.fields.find(f => f.role === role && values[f.id] !== undefined)
  const identity = { avatar: roleField('avatar'), title: roleField('title'), summary: roleField('summary') }
  const heading = new Set([identity.avatar?.id, identity.title?.id, identity.summary?.id])

  const answered = Object.fromEntries(Object.keys(values).map(id => [id, { answer: { state: 'answered' } }])) as unknown as Card['values']
  const contactLabel = COMMON_SECTIONS.find(s => s.contacts)?.label
  const sections = buildForm(catalog, COMMON_SECTIONS, communityId, answered, designItems(designById(designId))).map(s => ({
    label: s.label,
    fields: s.entries.map(e => e.field).filter(f => values[f.id] !== undefined && !heading.has(f.id)),
  }))
  const contacts = sections.find(s => s.label === contactLabel)?.fields ?? []

  const blocks = compositeBlocks(designId)
  const covered = new Set<string>()
  const composites: Row[] = []
  for (const block of blocks) {
    const parts = Object.entries(block.slot).flatMap(([prop, id]) => {
      const field = catalog.fields.find(f => f.id === id)
      return field && values[id] !== undefined ? [{ prop, field, value: values[id] }] : []
    })
    if (!parts.length || parts.some(p => covered.has(p.field.id))) continue
    parts.forEach(p => covered.add(p.field.id))
    composites.push({ key: block.dataKey, kind: block.kind, parts, label: block.label ?? parts[0].field.label })
  }

  const chapters: Chapter[] = sections
    .filter(s => s.label !== contactLabel)
    .map(s => {
      const ids = new Set(s.fields.map(f => f.id))
      return {
        label: s.label,
        rows: [
          // まとめた行は、先頭の項目がある章に置く
          ...composites.filter(row => row.kind !== 'field' && ids.has(row.parts[0].field.id)),
          ...s.fields.filter(f => !covered.has(f.id)).map((field): Row => ({ key: field.id, kind: 'field', field, value: values[field.id], label: field.label })),
        ],
      }
    })
    .filter(c => c.rows.length > 0)

  return { identity, contacts, chapters }
}
