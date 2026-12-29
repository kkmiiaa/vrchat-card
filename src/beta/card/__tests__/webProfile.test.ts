import { describe, expect, it } from 'vitest'
import { SEED_CATALOG, SEED_PROFILES } from '../../data/seed'
import { toPublicProfile } from '../../domain/search'
import { buildWebProfile, packRows } from '../webProfile'

const build = (id: string) => {
  const profile = toPublicProfile({ ...SEED_PROFILES.find(p => p.id === id)!, status: 'published' })!
  return { profile, ...buildWebProfile(SEED_CATALOG, profile.values, profile.communityIds, 'vrchat-v1') }
}

describe('行への詰め方', () => {
  it.each([[4], [2]])('%i 列のどの行にも穴を作らない', columns => {
    const spans = packRows(['L', 'M', 'S', 'M', 'S', 'S', 'S', 'M'], columns)
    let used = 0
    for (const span of spans) {
      used += span
      expect(used).toBeLessThanOrEqual(columns)
      used %= columns
    }
    expect(used).toBe(0)
  })

  it('次が入らない行は直前のマスを広げる', () => {
    expect(packRows(['S', 'L', 'S'], 4)).toEqual([4, 4, 4])
  })
})

describe('マスの組み立て', () => {
  it.each(['p-me', 'p-mio', 'p-me-trpg', 'p-kai'])('%s の公開値をすべて1回ずつ出す', id => {
    const { profile, identity, contacts, tiles } = build(id)
    const shown = [
      ...Object.values(identity).flatMap(f => f ? [f.id] : []),
      ...contacts.map(f => f.id),
      ...tiles.flatMap(t => t.kind === 'field' ? [t.field.id] : t.parts.map(p => p.field.id)),
    ]
    expect(shown.sort()).toEqual(Object.keys(profile.values).sort())
  })

  it('曜日と時刻は、選んでいるデザインに枠がなくても1つのマスになる', () => {
    expect(build('p-me').tiles.filter(t => t.kind === 'activity')).toHaveLength(1)
  })
})
