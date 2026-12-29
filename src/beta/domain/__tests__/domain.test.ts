import { describe, expect, it } from 'vitest'
import type { Card, SearchQuery } from '../../contracts'
import { COMMON_SECTIONS, SEED_CATALOG, SEED_CARDS, SEED_TEMPLATES, themeById } from '../../data/seed'
import { similarFields } from '../catalog'
import { buildForm } from '../form'
import { applyTemplate, CARD_DEFAULT_VISIBLE, createPresentation, resolveBlocks } from '../presentation'
import { fieldCoverage, filterableFields, searchCards, toPublicCard } from '../search'
import { nextFieldValue, normalizeValue } from '../values'

const field = (id: string) => SEED_CATALOG.fields.find(f => f.id === id)!
const me = () => structuredClone(SEED_CARDS.find(p => p.id === 'p-me')!)
const ids = (sections: ReturnType<typeof buildForm>) => sections.flatMap(s => s.entries.map(e => e.field.id))
const query = (patch: Partial<SearchQuery> = {}): SearchQuery => ({ keyword: '', communityIds: [], conditions: [], ...patch })
const found = (cards: Card[], patch: Partial<SearchQuery>) => searchCards(cards, SEED_CATALOG, query(patch), () => null).cards.map(p => p.id)

describe('buildForm', () => {
  it('選んだ界隈の項目だけが、基本・界隈・つながるの順で 1 回ずつ出る', () => {
    const sections = buildForm(SEED_CATALOG, COMMON_SECTIONS, 'c-vrchat')
    const list = ids(sections)
    expect(sections.map(s => s.label)).toEqual(['基本', 'VRChat', 'つながる'])
    expect(list).toContain('f-vrc-mic')
    expect(list).not.toContain('f-trpg-system')
    expect(new Set(list).size).toBe(list.length)
    expect(sections.at(-1)!.entries.map(e => e.field.id)).toContain('f-vrc-id')
  })

  it('界隈を外しても回答済みの項目は残る', () => {
    const sections = buildForm(SEED_CATALOG, COMMON_SECTIONS, null, me().values)
    expect(ids(sections)).toContain('f-vrc-mic')
  })

  it('廃止した項目は、回答がある人にだけ出る', () => {
    const catalog = { ...SEED_CATALOG, fields: SEED_CATALOG.fields.map(f => (f.id === 'f-vrc-mic' ? { ...f, lifecycle: 'deprecated' as const } : f)) }
    expect(ids(buildForm(catalog, COMMON_SECTIONS, 'c-vrchat'))).not.toContain('f-vrc-mic')
    expect(ids(buildForm(catalog, COMMON_SECTIONS, 'c-vrchat', me().values))).toContain('f-vrc-mic')
  })
})

describe('値', () => {
  it('0 と false は有効な回答、空や範囲外の選択肢は未回答', () => {
    expect(normalizeValue(field('f-vrc-mic'), 0)).toBe(0)
    expect(normalizeValue(field('f-vrc-mic'), 130)).toBe(100)
    expect(normalizeValue(field('f-trpg-beginner'), false)).toBe(false)
    expect(normalizeValue(field('f-language'), [])).toBeNull()
    expect(normalizeValue(field('f-language'), ['xx'])).toBeNull()
    expect(normalizeValue(field('f-name'), '  ')).toBeNull()
    expect(normalizeValue(field('f-link'), 'javascript:alert(1)')).toBeNull()
  })

  it('機微な項目は非公開・検索対象外で始まる', () => {
    const value = nextFieldValue(field('f-age'), undefined, { state: 'answered', value: '20s' }, 'now')
    expect(value).toMatchObject({ visibility: 'private', searchable: false })
  })
})

describe('公開投影と検索', () => {
  it('下書きと非公開の値は含まれない', () => {
    const card = me()
    expect(toPublicCard({ ...card, status: 'draft' }, null)).toBeNull()
    card.values['f-language'].visibility = 'private'
    expect(toPublicCard(card, null)!.values).not.toHaveProperty('f-language')
  })

  it('テンプレートに無い項目は、値があっても公開も検索もしない', () => {
    const card = me()
    const items = new Set(['f-name'])
    expect(Object.keys(toPublicCard(card, items)!.values)).toEqual(['f-name'])
    const condition = { fieldId: 'f-vrc-mic', op: 'range' as const, min: 50 }
    expect(searchCards([card], SEED_CATALOG, { keyword: '', communityIds: [], conditions: [condition] }, () => items).total).toBe(0)
  })

  it('テンプレートを指定すると、入力画面はその項目だけになる', () => {
    const items = new Set(['f-name', 'f-vrc-gender', 'f-x'])
    const sections = buildForm(SEED_CATALOG, COMMON_SECTIONS, 'c-vrchat', me().values, items)
    expect(ids(sections).sort()).toEqual([...items].sort())
  })

  it('一覧に載せないカードは検索に出ない', () => {
    expect(found([{ ...me(), listed: false }], {})).toEqual([])
  })

  it('非公開・検索オフの値では一致しない。公開のままなら表示はされる', () => {
    const card = me()
    card.values['f-vrc-mic'].searchable = false
    const condition = { fieldId: 'f-vrc-mic', op: 'range' as const, min: 50 }
    expect(found([card], { conditions: [condition] })).toEqual([])
    expect(toPublicCard(card, null)!.values['f-vrc-mic']).toBe(80)
    card.values['f-name'].visibility = 'private'
    expect(found([card], { keyword: 'ゆず' })).toEqual([])
  })

  it('AND 条件は同じプロフィール内で評価し、0% は未回答と区別する', () => {
    expect(found(SEED_CARDS, {
      communityIds: ['c-vrchat'],
      conditions: [{ fieldId: 'f-language', op: 'anyOf', value: ['ja'] }, { fieldId: 'f-vrc-mic', op: 'range', min: 80 }],
    }).sort()).toEqual(['p-me', 'p-mio'])
    expect(found(SEED_CARDS, { conditions: [{ fieldId: 'f-vrc-mic', op: 'range', max: 0 }] })).toEqual(['p-sumi'])
  })

  it('複数の界隈を指定するとどれかのカードが出る', () => {
    const found2 = found(SEED_CARDS, { communityIds: ['c-trpg', 'c-vtuber'] })
    expect(found2).toContain('p-haru')
    expect(found2).toContain('p-neon')
    expect(found2).not.toContain('p-kai')
  })

  it('キーワードは選択肢の表示名でも一致する', () => {
    expect(found(SEED_CARDS, { keyword: 'Quest' })).toContain('p-kai')
  })

  it('絞り込みに機微な項目を出さない', () => {
    expect(filterableFields(SEED_CATALOG, []).map(f => f.id)).not.toContain('f-age')
    expect(filterableFields(SEED_CATALOG, ['c-vrchat']).map(f => f.id)).toContain('f-vrc-mic')
  })

  it('カバレッジは下書きを検索可能に数えない', () => {
    const draft = { ...me(), status: 'draft' as const }
    expect(fieldCoverage([draft], 'c-vrchat', 'f-vrc-mic', () => null)).toEqual({ total: 1, answered: 1, searchable: 0 })
  })
})

describe('表示構成', () => {
  const fieldIds = Object.keys(me().values)

  it('名前などの役割を持つ項目はブロックにしない', () => {
    const blocks = resolveBlocks(createPresentation('p-me', 'web', themeById('paper')), SEED_CATALOG, fieldIds)
    expect(blocks.map(b => b.fieldId)).not.toContain('f-name')
    expect(blocks.every(b => !b.hidden)).toBe(true)
  })

  it('画像カードは初期表示数を超えた項目を非表示で足す', () => {
    const blocks = resolveBlocks(createPresentation('p-me', 'card', themeById('paper')), SEED_CATALOG, fieldIds)
    expect(blocks.filter(b => !b.hidden)).toHaveLength(CARD_DEFAULT_VISIBLE)
    expect(blocks.length).toBeGreaterThan(CARD_DEFAULT_VISIBLE)
  })

  it('テンプレート適用は見た目だけをコピーし、無い項目も末尾に残る', () => {
    const template = SEED_TEMPLATES.find(t => t.id === 'tpl-card')!
    const applied = applyTemplate(createPresentation('p-me', 'card', themeById('paper')), template)
    applied.blocks[0].hidden = true
    expect(template.blocks[0].hidden).toBe(false)
    const blocks = resolveBlocks(applied, SEED_CATALOG, fieldIds)
    expect(blocks.map(b => b.fieldId)).toContain('f-vrc-mic')
  })
})

describe('カタログ', () => {
  it('似たラベルの項目を知らせる', () => {
    expect(similarFields(SEED_CATALOG.fields, '活動時間帯', 'new').map(f => f.id)).toContain('f-active')
  })
})
