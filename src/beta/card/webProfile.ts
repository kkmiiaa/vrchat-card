/**
 * Web プロフィールに並べるマスを組み立てる。
 * 大きさは Data Type（まとめて描く項目はブロックの種類）で決まり、項目ごとの指定は持たない。
 */
import type { LayoutNode } from '@/blocks/types'
import type { CanonicalValue, Catalog, DataTypeKey, Field, Profile } from '../contracts'
import { COMMON_SECTIONS } from '../data/seed'
import { buildForm } from '../domain/form'
import { CARD_DESIGNS, designById } from './designs'

/** 横幅。PC の4列で S=1, M=2, L=4 */
export type TileSize = 'S' | 'M' | 'L'

export type TilePart = { prop: string; field: Field; value: CanonicalValue }

/** まとめて1つのマスに描くブロックの種類 */
export type CompositeKind = 'status' | 'marks' | 'activity'

const COMPOSITE_KINDS: Record<string, CompositeKind> = {
  'color-status': 'status',
  'mark-grid': 'marks',
  'mark-list': 'marks',
  activity: 'activity',
}

export type Tile = { key: string; label: string; subLabel?: string; size: TileSize } & (
  | { kind: 'field'; field: Field; value: CanonicalValue }
  | { kind: CompositeKind; parts: TilePart[] }
)

const SIZE_BY_TYPE: Record<DataTypeKey, TileSize> = {
  shortText: 'S', number: 'S', boolean: 'S', singleChoice: 'S', multiChoice: 'S',
  handle: 'S', url: 'S', image: 'S', tags: 'M', longText: 'L',
}

/** 並べる順: 長文、まとめた項目、短い項目、タグ */
const orderOf = (tile: Tile) =>
  tile.kind !== 'field' ? 1 : tile.size === 'L' ? 0 : tile.size === 'S' ? 2 : 3

type DesignBlock = { componentKey: string; dataKey: string; label?: string; subLabel?: string; slot: string | Record<string, string> }

/** デザインの枠を、見出しと対応する項目つきで取り出す。選んでいるデザインを優先する */
function designBlocks(designId: string | undefined): DesignBlock[] {
  const current = designById(designId)
  return [current, ...CARD_DESIGNS.filter(d => d.id !== current.id)].flatMap(design => {
    const definition = design.definition
    if (!definition) return []
    const walk = (node: LayoutNode): DesignBlock[] => {
      if ('children' in node) return node.children.flatMap(walk)
      if (node.type !== 'ref') return []
      const entry = definition.blockPool?.[node.blockId]
      const slot = entry?.dataKey ? design.slots[entry.dataKey] : undefined
      if (!entry?.dataKey || !slot) return []
      const label = node.label ?? entry.label
      return [{
        componentKey: entry.componentKey, dataKey: entry.dataKey, slot,
        label: typeof label === 'string' ? label : undefined,
        subLabel: node.subLabel ?? (entry as { subLabel?: string }).subLabel,
      }]
    }
    return [...walk(definition.web.layout), ...walk(definition.card.layout)]
  })
}

export function buildWebProfile(
  catalog: Catalog,
  values: Record<string, CanonicalValue>,
  communityIds: string[],
  designId: string | undefined,
) {
  const byId = new Map(catalog.fields.map(f => [f.id, f]))
  const roleField = (role: Field['role']) => catalog.fields.find(f => f.role === role && values[f.id] !== undefined)
  const identity = { avatar: roleField('avatar'), title: roleField('title'), summary: roleField('summary') }

  // 入力フォームと同じ順で、見出しに使わない項目を並べる
  const answered = Object.fromEntries(Object.keys(values).map(id => [id, { answer: { state: 'answered' } }])) as unknown as Profile['values']
  const fields = buildForm(catalog, COMMON_SECTIONS, communityIds, answered)
    .flatMap(s => s.entries.map(e => e.field))
  const heading = new Set([identity.avatar?.id, identity.title?.id, identity.summary?.id])
  const ids = [...new Set([...fields.map(f => f.id), ...Object.keys(values)])]
    .filter(id => values[id] !== undefined && byId.has(id) && !heading.has(id))

  const isContact = (id: string) => ['handle', 'url'].includes(byId.get(id)!.dataType)
  const contacts = ids.filter(isContact).map(id => byId.get(id)!)

  const blocks = designBlocks(designId)
  const covered = new Set<string>()
  const tiles: Tile[] = []

  for (const block of blocks) {
    const kind = COMPOSITE_KINDS[block.componentKey]
    if (!kind || typeof block.slot === 'string') continue
    const parts = Object.entries(block.slot).flatMap(([prop, id]) => {
      const field = byId.get(id)
      return field && values[id] !== undefined ? [{ prop, field, value: values[id] }] : []
    })
    if (!parts.length || parts.some(p => covered.has(p.field.id))) continue
    parts.forEach(p => covered.add(p.field.id))
    tiles.push({ key: block.dataKey, kind, parts, size: 'M', label: block.label ?? parts[0].field.label, subLabel: block.subLabel })
  }

  for (const id of ids) {
    if (covered.has(id) || isContact(id)) continue
    const field = byId.get(id)!
    const subLabel = blocks.find(b => b.slot === id && b.subLabel)?.subLabel
    tiles.push({ key: id, kind: 'field', field, value: values[id], size: SIZE_BY_TYPE[field.dataType], label: field.label, subLabel })
  }

  return { identity, contacts, tiles: tiles.sort((a, b) => orderOf(a) - orderOf(b)) }
}

/**
 * 順番を変えずに行へ詰める。次のマスが入らない行と最後の行は、直前のマスを広げて埋める。
 * 戻り値は各マスの列数。
 */
export function packRows(sizes: TileSize[], columns: number): number[] {
  const spans: number[] = []
  let used = 0
  const fill = () => {
    if (used > 0 && used < columns) spans[spans.length - 1] += columns - used
    used = 0
  }
  for (const size of sizes) {
    const span = Math.min(columns, size === 'S' ? 1 : size === 'M' ? 2 : 4)
    if (used + span > columns) fill()
    spans.push(span)
    used = (used + span) % columns
  }
  fill()
  return spans
}
