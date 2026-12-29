import type {
  CanonicalValue,
  Catalog,
  Field,
  Profile,
  PublicProfile,
  SearchCondition,
  SearchQuery,
  SearchResult,
} from '../contracts'

/** 公開してよい情報だけを取り出す。下書きは null */
export function toPublicProfile(profile: Profile): PublicProfile | null {
  if (profile.status !== 'published') return null
  const values: Record<string, CanonicalValue> = {}
  const searchableFieldIds: string[] = []
  for (const entry of Object.values(profile.values)) {
    if (entry.visibility !== 'public' || entry.answer.state !== 'answered') continue
    values[entry.fieldId] = entry.answer.value
    if (entry.searchable) searchableFieldIds.push(entry.fieldId)
  }
  return {
    id: profile.id,
    handle: profile.handle,
    communityIds: profile.communities.filter(c => c.visibility === 'public').map(c => c.communityId),
    values,
    searchableFieldIds,
    updatedAt: profile.updatedAt,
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

function keywordMatches(profile: PublicProfile, fields: Map<string, Field>, keyword: string): boolean {
  const words = keyword.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const texts = profile.searchableFieldIds.flatMap(id => {
    const field = fields.get(id)
    const value = profile.values[id]
    if (!field || value === undefined) return []
    return (Array.isArray(value) ? value : [String(value)]).map(v => field.options?.find(o => o.id === v)?.label ?? v)
  })
  const haystack = [profile.handle, ...texts].join('\n').toLowerCase()
  return words.every(w => haystack.includes(w))
}

export function searchProfiles(profiles: Profile[], catalog: Catalog, query: SearchQuery): SearchResult {
  const fields = new Map(catalog.fields.map(f => [f.id, f]))
  const conditions = query.conditions.filter(isActiveCondition)

  const matched = profiles
    .map(toPublicProfile)
    .filter((p): p is PublicProfile => p !== null)
    .filter(p => {
      if (!query.communityIds.length) return true
      const joined = (id: string) => p.communityIds.includes(id)
      return query.communityMatch === 'all' ? query.communityIds.every(joined) : query.communityIds.some(joined)
    })
    .filter(p =>
      conditions.every(c => p.searchableFieldIds.includes(c.fieldId) && matchesCondition(p.values[c.fieldId], c)),
    )
    .filter(p => keywordMatches(p, fields, query.keyword))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  return { profiles: matched, total: matched.length }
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
export function fieldCoverage(profiles: Profile[], communityId: string, fieldId: string): Coverage {
  const members = profiles.filter(p => p.communities.some(c => c.communityId === communityId))
  const answered = members.filter(p => p.values[fieldId]?.answer.state === 'answered')
  const searchable = members.filter(p => toPublicProfile(p)?.searchableFieldIds.includes(fieldId))
  return { total: members.length, answered: answered.length, searchable: searchable.length }
}
