/** 運営のカタログ操作で守る規則 */
import type { DataTypeKey, Field, SearchPolicy } from '../contracts'

export const DATA_TYPE_LABELS: Record<DataTypeKey, string> = {
  shortText: '短い文字', longText: '長い文章', number: '数値', boolean: 'はい／いいえ', singleChoice: '1つ選択',
  multiChoice: '複数選択', tags: '自由タグ', url: 'URL', handle: 'アカウントID', image: '画像',
}

export const SEARCH_POLICIES: Record<DataTypeKey, SearchPolicy[]> = {
  shortText: ['none', 'text'], longText: ['none', 'text'], number: ['none', 'range'], boolean: ['none', 'equals'],
  singleChoice: ['none', 'anyOf'], multiChoice: ['none', 'anyOf'], tags: ['none', 'text'], url: ['none'], handle: ['none'], image: ['none'],
}

export const SEARCH_POLICY_LABELS: Record<SearchPolicy, string> = {
  none: '検索しない', text: 'キーワード', equals: '一致', anyOf: 'いずれかを含む', range: '数値の範囲',
}

export const hasOptions = (type: DataTypeKey) => type === 'singleChoice' || type === 'multiChoice'

export const KEY_PATTERN = /^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/

/** 意味の重複を登録前に気づけるようにする */
export function similarFields(fields: Field[], label: string, selfId: string): Field[] {
  const needle = label.trim().toLowerCase()
  if (needle.length < 2) return []
  return fields.filter(f => f.id !== selfId && (f.label.toLowerCase().includes(needle) || needle.includes(f.label.toLowerCase())))
}
