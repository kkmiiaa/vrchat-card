import { describe, expect, it } from 'vitest'
import type { Profile, SearchQuery } from '../../contracts'
import { COMMON_SECTIONS, SEED_CATALOG, SEED_PROFILES, SEED_TEMPLATES, themeById } from '../../data/seed'
import { similarFields } from '../catalog'
import { buildForm } from '../form'
import { applyTemplate, CARD_DEFAULT_VISIBLE, createPresentation, resolveBlocks } from '../presentation'
import { fieldCoverage, filterableFields, searchProfiles, toPublicProfile } from '../search'
import { nextFieldValue, normalizeValue } from '../values'

const field = (id: string) => SEED_CATALOG.fields.find(f => f.id === id)!
const me = () => structuredClone(SEED_PROFILES.find(p => p.id === 'p-me')!)
const ids = (sections: ReturnType<typeof buildForm>) => sections.flatMap(s => s.entries.map(e => e.field.id))
const query = (patch: Partial<SearchQuery> = {}): SearchQuery => ({ keyword: '', communityIds: [], communityMatch: 'any', conditions: [], ...patch })
const found = (profiles: Profile[], patch: Partial<SearchQuery>) => searchProfiles(profiles, SEED_CATALOG, query(patch)).profiles.map(p => p.id)

describe('buildForm', () => {
  it('界隈を選ぶと推奨項目が出て、複数界隈の共通項目は 1 回だけ出る', () => {
    const list = ids(buildForm(SEED_CATALOG, COMMON_SECTIONS, ['c-vrchat', 'c-trpg']))
    expect(list).toContain('f-vrc-mic')
    expect(list).toContain('f-trpg-system')
    expect(list).not.toContain('f-vt-genre')
    expect(list.filter(id => id === 'f-active')).toHaveLength(1)
    expect(new Set(list).size).toBe(list.length)
  })

  it('界隈を外しても回答済みの項目は残る', () => {
    const sections = buildForm(SEED_CATALOG, COMMON_SECTIONS, [], me().values)
    expect(ids(sections)).toContain('f-vrc-mic')
  })

  it('廃止した項目は、回答がある人にだけ出る', () => {
    const catalog = { ...SEED_CATALOG, fields: SEED_CATALOG.fields.map(f => (f.id === 'f-vrc-mic' ? { ...f, lifecycle: 'deprecated' as const } : f)) }
    expect(ids(buildForm(catalog, COMMON_SECTIONS, ['c-vrchat']))).not.toContain('f-vrc-mic')
    expect(ids(buildForm(catalog, COMMON_SECTIONS, ['c-vrchat'], me().values))).toContain('f-vrc-mic')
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
  it('下書き・非公開の値・非公開の所属は含まれない', () => {
    const profile = me()
    expect(toPublicProfile({ ...profile, status: 'draft' })).toBeNull()
    expect(toPublicProfile(profile)!.values).not.toHaveProperty('f-age')
    profile.communities[0].visibility = 'private'
    expect(toPublicProfile(profile)!.communityIds).toEqual([])
    expect(found([profile], { communityIds: ['c-vrchat'] })).toEqual([])
  })

  it('非公開・検索オフの値では一致しない。公開のままなら表示はされる', () => {
    const profile = me()
    profile.values['f-vrc-mic'].searchable = false
    const condition = { fieldId: 'f-vrc-mic', op: 'range' as const, min: 50 }
    expect(found([profile], { conditions: [condition] })).toEqual([])
    expect(toPublicProfile(profile)!.values['f-vrc-mic']).toBe(80)
    profile.values['f-name'].visibility = 'private'
    expect(found([profile], { keyword: 'ゆず' })).toEqual([])
  })

  it('AND 条件は同じプロフィール内で評価し、0% は未回答と区別する', () => {
    expect(found(SEED_PROFILES, {
      communityIds: ['c-vrchat'],
      conditions: [{ fieldId: 'f-language', op: 'anyOf', value: ['ja'] }, { fieldId: 'f-vrc-mic', op: 'range', min: 80 }],
    }).sort()).toEqual(['p-me', 'p-mio'])
    expect(found(SEED_PROFILES, { conditions: [{ fieldId: 'f-vrc-mic', op: 'range', max: 0 }] })).toEqual(['p-sumi'])
  })

  it('界隈横断の「どれか」と「すべて」', () => {
    const communityIds = ['c-trpg', 'c-vrchat']
    expect(found(SEED_PROFILES, { communityIds, communityMatch: 'all' })).toEqual(['p-haru'])
    expect(found(SEED_PROFILES, { communityIds }).length).toBeGreaterThan(1)
  })

  it('キーワードは選択肢の表示名でも一致する', () => {
    expect(found(SEED_PROFILES, { keyword: 'Quest' })).toContain('p-kai')
  })

  it('絞り込みに機微な項目を出さない', () => {
    expect(filterableFields(SEED_CATALOG, []).map(f => f.id)).not.toContain('f-age')
    expect(filterableFields(SEED_CATALOG, ['c-vrchat']).map(f => f.id)).toContain('f-vrc-mic')
  })

  it('カバレッジは下書きを検索可能に数えない', () => {
    const draft = { ...me(), status: 'draft' as const }
    expect(fieldCoverage([draft], 'c-vrchat', 'f-vrc-mic')).toEqual({ total: 1, answered: 1, searchable: 0 })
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
    const template = SEED_TEMPLATES.find(t => t.id === 'tpl-stream')!
    const applied = applyTemplate(createPresentation('p-me', 'web', themeById('paper')), template)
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
