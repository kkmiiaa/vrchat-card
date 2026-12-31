import { describe, expect, it } from 'vitest'
import type { Card, SearchQuery } from '../../contracts'
import { COMMON_SECTIONS, SEED_CATALOG, SEED_CARDS } from '../../data/seed'
import { similarFields } from '../catalog'
import { buildForm } from '../form'
import { fieldCoverage, filterableFields, searchCards, toPublicCard, type CardLookup } from '../search'
import { nextFieldValue, normalizeValue } from '../values'

const field = (id: string) => SEED_CATALOG.fields.find(f => f.id === id)!
const me = () => structuredClone(SEED_CARDS.find(p => p.id === 'p-me')!)
const ids = (sections: ReturnType<typeof buildForm>) => sections.flatMap(s => s.entries.map(e => e.field.id))
const query = (patch: Partial<SearchQuery> = {}): SearchQuery => ({ keyword: '', communityId: null, templateId: null, conditions: [], ...patch })
const lookup: CardLookup = { itemsOf: () => null, templateOf: () => 'standard' }
const found = (cards: Card[], patch: Partial<SearchQuery>) => searchCards(cards, SEED_CATALOG, query(patch), lookup).cards.map(p => p.id)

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

  it('機微な項目は検索の対象にしない', () => {
    const value = nextFieldValue(field('f-age'), undefined, { state: 'answered', value: '20s' }, 'now')
    expect(value).toMatchObject({ visibility: 'public', searchable: false })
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
    expect(searchCards([card], SEED_CATALOG, { keyword: '', communityId: 'c-vrchat', templateId: null, conditions: [condition] }, { ...lookup, itemsOf: () => items }).total).toBe(0)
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
    expect(found([card], { communityId: 'c-vrchat', conditions: [condition] })).toEqual([])
    expect(toPublicCard(card, null)!.values['f-vrc-mic']).toBe(80)
    card.values['f-name'].visibility = 'private'
    expect(found([card], { keyword: 'ゆず' })).toEqual([])
  })

  it('AND 条件は同じプロフィール内で評価し、0% は未回答と区別する', () => {
    expect(found(SEED_CARDS, {
      communityId: 'c-vrchat',
      conditions: [{ fieldId: 'f-language', op: 'anyOf', value: ['ja'] }, { fieldId: 'f-vrc-mic', op: 'range', min: 80 }],
    }).sort()).toEqual(['p-me', 'p-mio'])
    expect(found(SEED_CARDS, { communityId: 'c-vrchat', conditions: [{ fieldId: 'f-vrc-mic', op: 'range', max: 0 }] })).toEqual(['p-sumi'])
  })

  it('全体検索は文字列だけで、条件は効かない', () => {
    const condition = { fieldId: 'f-vrc-mic', op: 'range' as const, min: 100 }
    expect(found(SEED_CARDS, { conditions: [condition] })).toEqual(found(SEED_CARDS, {}))
    expect(filterableFields(SEED_CATALOG, null)).toEqual([])
  })

  it('テンプレートを指定すると、そのテンプレートのカードだけを、持っている項目でしぼれる', () => {
    const condition = { fieldId: 'f-vrc-trust', op: 'anyOf' as const, value: ['trusted'] }
    const templateOf = (c: Card) => (c.id === 'p-mio' ? 'vrchat-v2' : 'vrchat-v1')
    const items = new Set(['f-name', 'f-vrc-trust'])
    const search = (templateId: string | null, templateItems: Set<string> | null) =>
      searchCards(SEED_CARDS, SEED_CATALOG, query({ communityId: 'c-vrchat', templateId, conditions: [condition] }), { ...lookup, templateOf }, templateItems)
    // 界隈の検索項目ではない条件は、界隈内では効かない
    expect(search(null, null).total).toBeGreaterThan(1)
    expect(search('vrchat-v2', items).cards.map(p => p.id)).toEqual(['p-mio'])
    expect(filterableFields(SEED_CATALOG, 'c-vrchat', items).map(f => f.id)).toEqual(['f-vrc-trust'])
  })

  it('キーワードは選択肢の表示名でも一致する', () => {
    expect(found(SEED_CARDS, { keyword: 'Quest' })).toContain('p-kai')
  })

  it('絞り込みに機微な項目を出さない', () => {
    expect(filterableFields(SEED_CATALOG, 'c-trpg').map(f => f.id)).not.toContain('f-age')
    expect(filterableFields(SEED_CATALOG, 'c-vrchat').map(f => f.id)).toContain('f-vrc-mic')
  })

  it('カバレッジは下書きを検索可能に数えない', () => {
    const draft = { ...me(), status: 'draft' as const }
    expect(fieldCoverage([draft], 'c-vrchat', 'f-vrc-mic', () => null)).toEqual({ total: 1, answered: 1, searchable: 0 })
  })
})

describe('カタログ', () => {
  it('似たラベルの項目を知らせる', () => {
    expect(similarFields(SEED_CATALOG.fields, '活動時間帯', 'new').map(f => f.id)).toContain('f-active')
  })
})
