import { describe, expect, it } from 'vitest'
import { cardV1Definition } from '@/templates/v1Definition'
import { cardV2Definition } from '@/templates/v2Definition'
import { SEED_CATALOG } from '../../data/seed'
import { CARD_DESIGNS, slotFieldIds } from '../designs'
import { toBlockValue, toCardValues } from '../values'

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

  it('OK・NG は固定項目の位置へ入れ、固定項目がない枠には追加項目として入れる', () => {
    const values = { 'f-vrc-ok-near': 'great', 'f-vrc-ok-adult': 'ng' }
    const v = convert('vrchat-v1', cardV1Definition, values)
    expect(v['mark-grid1']).toMatchObject({ marks: { 1: '◎', 5: '✕' }, custom: [] })
    expect(v.interactions).toMatchObject({ marks: {}, custom: [{ label: '近距離', mark: '◎' }, { label: '下ネタ', mark: '✗' }] })
  })

  it('曜日は月曜始まりの真偽値、時刻は HH:00 の文字列にする', () => {
    const v = convert('vrchat-v2', cardV2Definition, { 'f-vrc-days': ['mon', 'sun'], 'f-vrc-weekday-start': 'h22' })
    expect(v.activity).toMatchObject({ days: [true, false, false, false, false, false, true], weekdayStart: '22:00' })
  })

  it('印はブロック側の字に揃え、終了時刻だけでも表示できる', () => {
    const v = convert('vrchat-v1', cardV1Definition, { 'f-vrc-ok-violence': 'ng' })
    expect(v.interactions).toMatchObject({ custom: [{ label: '暴言/暴力', mark: '✗' }] })
    expect(v['mark-grid1']).toMatchObject({ marks: { 4: '✕' } })
    const activity = convert('vrchat-v2', cardV2Definition, { 'f-vrc-weekday-end': 'h1' }).activity
    expect(activity).toMatchObject({ weekdayStart: '？', weekdayEnd: '01:00' })
  })
})

describe('性別ブロック', () => {
  it('選んだ値を tag に入れる（空だと未設定表示になる）', () => {
    const field = SEED_CATALOG.fields.find(f => f.id === 'f-vrc-gender')!
    expect(toBlockValue({ componentKey: 'gender', dataKey: 'gender' }, field, 'female')).toEqual({ tag: 'female', display: '女性' })
  })
})
