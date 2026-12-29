import type {
  CanonicalValue,
  Catalog,
  Field,
  Card,
  PublicCard,
  SearchCondition,
  SearchQuery,
  SearchResult,
} from '../contracts'

/** テンプレートが持つ項目。null は範囲なし */
export type Items = ReadonlySet<string> | null
export type ItemsOf = (card: Card) => Items

/** 公開してよい情報だけを取り出す。テンプレートに無い項目は、値が残っていても出さない。下書きは null */
export function toPublicCard(card: Card, items: Items): PublicCard | null {
  if (card.status !== 'published') return null
  const values: Record<string, CanonicalValue> = {}
  const searchableFieldIds: string[] = []
  for (const entry of Object.values(card.values)) {
    if (entry.visibility !== 'public' || entry.answer.state !== 'answered' || (items && !items.has(entry.fieldId))) continue
    values[entry.fieldId] = entry.answer.value
    if (entry.searchable) searchableFieldIds.push(entry.fieldId)
  }
  return {
    id: card.id,
    handle: card.handle,
    communityId: card.communityId,
    listed: card.listed,
    values,
    searchableFieldIds,
    updatedAt: card.updatedAt,
  }
}

export function matchesCondition(value: CanonicalValue, condition: SearchCondition): boolean {
  switch (condition.op) {
    case 'text': {
      const needle = condition.value.trim().toLowerCase()
      const haystack = Array.isArray(value) ? value : [String(value)]
      return haystack.some(v => v.toLowerCase().includes(needle))
    }
    case 'equals':
      return value === condition.value
    case 'anyOf': {
      const held = Array.isArray(value) ? value : [String(value)]
      return condition.value.some(v => held.includes(v))
    }
    case 'range':
      return typeof value === 'number' && value >= (condition.min ?? -Infinity) && value <= (condition.max ?? Infinity)
  }
}

/** 条件として意味を持たないもの（未選択など）は無視する */
export function isActiveCondition(c: SearchCondition): boolean {
  if (c.op === 'anyOf') return c.value.length > 0
  if (c.op === 'text') return c.value.trim() !== ''
  if (c.op === 'range') return c.min !== undefined || c.max !== undefined
  return true
}

function keywordMatches(card: PublicCard, fields: Map<string, Field>, keyword: string): boolean {
  const words = keyword.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const texts = card.searchableFieldIds.flatMap(id => {
    const field = fields.get(id)
    const value = card.values[id]
    if (!field || value === undefined) return []
    return (Array.isArray(value) ? value : [String(value)]).map(v => field.options?.find(o => o.id === v)?.label ?? v)
  })
  const haystack = [card.handle, ...texts].join('\n').toLowerCase()
  return words.every(w => haystack.includes(w))
}

export function searchCards(cards: Card[], catalog: Catalog, query: SearchQuery, itemsOf: ItemsOf): SearchResult {
  const fields = new Map(catalog.fields.map(f => [f.id, f]))
  const conditions = query.conditions.filter(isActiveCondition)

  const matched = cards
    .map(c => toPublicCard(c, itemsOf(c)))
    .filter((p): p is PublicCard => p !== null)
    // 一覧に載せないカードは検索にも出さない
    .filter(p => p.listed)
    .filter(p => !query.communityIds.length || (p.communityId !== null && query.communityIds.includes(p.communityId)))
    .filter(p =>
      conditions.every(c => p.searchableFieldIds.includes(c.fieldId) && matchesCondition(p.values[c.fieldId], c)),
    )
    .filter(p => keywordMatches(p, fields, query.keyword))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  return { cards: matched, total: matched.length }
}

/**
 * 検索条件に出せる項目。
 * 界隈指定があればその filterOrder、なければ検索可能な共通項目。
 */
export function filterableFields(catalog: Catalog, communityIds: string[]): Field[] {
  const byId = new Map(catalog.fields.map(f => [f.id, f]))
  const searchable = (f: Field | undefined): f is Field =>
    !!f && f.lifecycle === 'active' && f.searchPolicy !== 'none' && f.searchPolicy !== 'text' && f.sensitivity === 'normal'

  const ids = communityIds.length
    ? catalog.communityFields
        .filter(cf => communityIds.includes(cf.communityId) && cf.filterOrder !== null)
        .sort((a, b) => a.filterOrder! - b.filterOrder!)
        .map(cf => cf.fieldId)
    : catalog.fields.filter(f => f.scope === 'common').map(f => f.id)

  return [...new Set(ids)].map(id => byId.get(id)).filter(searchable)
}

export type Coverage = { total: number; answered: number; searchable: number }

/** 界隈ごとの入力率・検索可能率（RFC §7 の指標） */
export function fieldCoverage(cards: Card[], communityId: string, fieldId: string, itemsOf: ItemsOf): Coverage {
  const members = cards.filter(p => p.communityId === communityId)
  const answered = members.filter(p => p.values[fieldId]?.answer.state === 'answered')
  const searchable = members.filter(p => toPublicCard(p, itemsOf(p))?.searchableFieldIds.includes(fieldId))
  return { total: members.length, answered: answered.length, searchable: searchable.length }
}
