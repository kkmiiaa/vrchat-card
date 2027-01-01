import { describe, expect, it } from 'vitest'
import { COMMON_SECTIONS, SEED_CATALOG, SEED_CARDS, SEED_PRESENTATIONS } from '../../data/seed'
import { buildForm } from '../../domain/form'
import { toPublicCard } from '../../domain/search'
import { designById, designItems, designsFor } from '../designs'
import { buildWebView } from '../cardWebView'

const designOf = (id: string) => SEED_PRESENTATIONS.find(p => p.cardId === id)?.designId
const build = (id: string) => {
  const card = toPublicCard({ ...SEED_CARDS.find(c => c.id === id)!, status: 'published' }, designItems(designById(designOf(id))))!
  return { card, ...buildWebView(SEED_CATALOG, card.values, card.communityId, designOf(id)) }
}

describe('カードの Web 表示', () => {
  it.each(['p-me', 'p-mio', 'p-me-trpg', 'p-mio-live'])('%s の公開値をすべて1回ずつ出す', id => {
    const { card, identity, contacts, chapters } = build(id)
    const shown = [
      ...Object.values(identity).flatMap(f => f ? [f.id] : []),
      ...contacts.map(f => f.id),
      ...chapters.flatMap(c => c.rows.flatMap(r => r.kind === 'field' ? [r.field.id] : r.parts.map(p => p.field.id))),
    ]
    expect(shown.sort()).toEqual(Object.keys(card.values).sort())
  })

  it('章の名前と順番は入力画面と同じ', () => {
    const form = buildForm(SEED_CATALOG, COMMON_SECTIONS, 'c-vrchat').map(s => s.label)
    const { chapters } = build('p-me')
    expect(form).toEqual(['基本', 'VRChat', 'つながる'])
    expect(chapters.map(c => c.label)).toEqual(['基本', 'VRChat'])
  })

  it('曜日と時刻は1行になる', () => {
    expect(build('p-mio').chapters.flatMap(c => c.rows).filter(r => r.kind === 'activity')).toHaveLength(1)
  })

  it.each(SEED_CARDS.map(c => c.id))('例のデータ %s は、テンプレートに無い項目を持たない', id => {
    const items = designItems(designById(designOf(id)))
    const held = Object.keys(SEED_CARDS.find(c => c.id === id)!.values)
    expect(held.filter(f => items && !items.has(f))).toEqual([])
  })

  it('専用テンプレートがある界隈は「おまかせ」を出さない', () => {
    expect(designsFor('c-vrchat').map(d => d.id)).toEqual(['vrchat-v1', 'vrchat-v2'])
    expect(designsFor('c-trpg').map(d => d.id)).toEqual(['standard'])
  })
})

