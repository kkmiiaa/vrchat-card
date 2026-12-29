import { describe, expect, it } from 'vitest'
import { COMMON_SECTIONS, SEED_CATALOG, SEED_CARDS } from '../../data/seed'
import { buildForm } from '../../domain/form'
import { toPublicCard } from '../../domain/search'
import { buildWebView } from '../cardWebView'

const build = (id: string) => {
  const card = toPublicCard({ ...SEED_CARDS.find(c => c.id === id)!, status: 'published' })!
  return { card, ...buildWebView(SEED_CATALOG, card.values, card.communityId, 'vrchat-v1') }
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

  it('曜日と時刻は、選んでいるデザインに枠がなくても1行になる', () => {
    expect(build('p-me').chapters.flatMap(c => c.rows).filter(r => r.kind === 'activity')).toHaveLength(1)
  })
})
