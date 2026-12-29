import type { Answer, CanonicalValue, Field, ProfileFieldValue } from '../contracts'

/** 型に合わせて正規化する。回答として扱えないものは null（＝未回答） */
export function normalizeValue(field: Field, raw: unknown): CanonicalValue | null {
  const c = field.constraints ?? {}
  switch (field.dataType) {
    case 'number': {
      if (typeof raw !== 'number' || !Number.isFinite(raw)) return null
      return Math.min(c.max ?? Infinity, Math.max(c.min ?? -Infinity, raw))
    }
    case 'boolean':
      return typeof raw === 'boolean' ? raw : null
    case 'multiChoice': {
      if (!Array.isArray(raw)) return null
      const allowed = new Set((field.options ?? []).map(o => o.id))
      const next = [...new Set(raw.filter((v): v is string => typeof v === 'string' && allowed.has(v)))]
      return next.length ? next : null
    }
    case 'tags': {
      if (!Array.isArray(raw)) return null
      const next = [...new Set(raw.filter((v): v is string => typeof v === 'string').map(v => v.trim().slice(0, c.maxLength ?? 40)).filter(Boolean))]
      return next.length ? next.slice(0, c.maxItems ?? 20) : null
    }
    case 'singleChoice':
      return typeof raw === 'string' && (field.options ?? []).some(o => o.id === raw) ? raw : null
    case 'url': {
      if (typeof raw !== 'string') return null
      const text = raw.trim()
      return /^https?:\/\/[^\s]+$/i.test(text) ? text : null
    }
    case 'handle': {
      if (typeof raw !== 'string') return null
      const text = raw.replace(/^@/, '').trim()
      return text ? text : null
    }
    case 'image':
      return typeof raw === 'string' && /^(data:image\/|https:\/\/|\/)/.test(raw) ? raw : null
    case 'shortText':
    case 'longText': {
      if (typeof raw !== 'string') return null
      const text = raw.slice(0, c.maxLength ?? 2000)
      return text.trim() ? text : null
    }
  }
}

export function answeredValue(entry: ProfileFieldValue | undefined): CanonicalValue | null {
  return entry?.answer.state === 'answered' ? entry.answer.value : null
}

/** 新しい回答を作る。既存の公開・検索設定は引き継ぐ */
export function nextFieldValue(
  field: Field,
  previous: ProfileFieldValue | undefined,
  answer: Answer,
  now: string,
): ProfileFieldValue {
  const sensitive = field.sensitivity === 'sensitive'
  const visibility = previous?.visibility ?? (sensitive ? 'private' : 'public')
  const searchable = previous?.searchable ?? (!sensitive && field.searchPolicy !== 'none')
  return {
    fieldId: field.id,
    fieldVersion: field.version,
    answer,
    visibility,
    searchable: visibility === 'public' && searchable,
    updatedAt: now,
  }
}

export function formatValue(field: Field, value: CanonicalValue): string {
  const label = (id: string) => field.options?.find(o => o.id === id)?.label ?? id
  if (Array.isArray(value)) return value.map(label).join(' / ')
  if (typeof value === 'boolean') return value ? 'はい' : 'いいえ'
  if (typeof value === 'number') return `${value}${field.unit ?? ''}`
  return field.dataType === 'singleChoice' ? label(value) : value
}
