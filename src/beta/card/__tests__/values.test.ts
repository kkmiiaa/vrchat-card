import { describe, expect, it } from 'vitest'
import { cardV1Definition } from '@/templates/v1Definition'
import { cardV2Definition } from '@/templates/v2Definition'
import { SEED_CATALOG } from '../../data/seed'
import { CARD_DESIGNS, slotFieldIds } from '../designs'
import { toCardValues } from '../values'

const design = (id: string) => CARD_DESIGNS.find(d => d.id === id)!
const convert = (id: string, definition: typeof cardV1Definition, values: Parameters<typeof toCardValues>[3]) =>
  toCardValues(definition, design(id).slots, SEED_CATALOG.fields, values) as Record<string, unknown>

describe('カードの枠への変換', () => {
  it('対応表の Field はすべてカタログにある', () => {
    const known = new Set(SEED_CATALOG.fields.map(f => f.id))
    for (const d of CARD_DESIGNS) for (const id of slotFieldIds(d)) expect(known).toContain(id)
  })

  it('選択肢はブロック側の同じラベルの値に揃える', () => {
    const v = convert('vrchat-v1', cardV1Definition, { 'f-vrc-env': ['pcvr'], 'f-vrc-friend': 'interested', 'f-vrc-mic': 0 })
    expect(v.playEnv).toEqual(['pcvr'])
    expect(v.friendPolicy).toEqual(['frPolicyIfInterested'])
    expect(v.micOnRate).toBe(0)
  })

  it('複数の項目を1つの枠にまとめ、値がない枠は作らない', () => {
    const v = convert('vrchat-v2', cardV2Definition, { 'f-vrc-status-blue': 'OK', 'f-vrc-friend': 'anyone' })
    expect(v.status).toEqual({ blue: 'OK' })
    expect(v['sns-with-friend-policy1']).toEqual({ id: '', friendPolicy: 'frPolicyAnyone' })
    expect(v).not.toHaveProperty('name')
  })
})
