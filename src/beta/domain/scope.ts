/** 公開の範囲。保存は status と listed の組、利用者には1つの選択として見せる */
import type { Card } from '../contracts'

export type Scope = 'private' | 'unlisted' | 'public'

export const SCOPES: { id: Scope; label: string; note: string; patch: Pick<Card, 'status' | 'listed'> }[] = [
  { id: 'private', label: '非公開', note: '自分だけが見られます', patch: { status: 'draft', listed: false } },
  { id: 'unlisted', label: 'URL を知っている人だけ', note: 'URL を渡した相手だけが見られます。ほかのカードとも結び付きません', patch: { status: 'published', listed: false } },
  { id: 'public', label: 'みんなに公開', note: 'プロフィールのカード一覧と検索にも出ます', patch: { status: 'published', listed: true } },
]

export const scopeOf = (card: Pick<Card, 'status' | 'listed'>) =>
  SCOPES[card.status !== 'published' ? 0 : card.listed ? 2 : 1]
