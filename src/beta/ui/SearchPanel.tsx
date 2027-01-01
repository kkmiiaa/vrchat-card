'use client'

import { useState } from 'react'
import { CARD_DESIGNS, designItems } from '../card/designs'
import type { Card, Field, SearchCondition } from '../contracts'
import { filterableFields, isActiveCondition, searchCards } from '../domain/search'
import { cardItems, getPresentation, useBeta } from '../store/store'
import LevelPicker from './LevelPicker'
import { Dialog, ResultCard } from './parts'

function Filter({ field, condition, onChange }: {
  field: Field
  condition: SearchCondition | undefined
  onChange: (c: SearchCondition | null) => void
}) {
  if (field.searchPolicy === 'range') {
    const min = condition?.op === 'range' ? condition.min : undefined
    return (
      <label>
        <span className="vc-row">
          <input type="range" className="vc-range" aria-label={field.label} min={field.constraints?.min ?? 0} max={field.constraints?.max ?? 100}
            step={field.constraints?.step ?? 1} value={min ?? field.constraints?.min ?? 0} data-empty={min === undefined}
            onChange={e => onChange({ fieldId: field.id, op: 'range', min: Number(e.target.value) })} />
          <button type="button" className="vc-btn vc-btn-sm" disabled={min === undefined} onClick={() => onChange(null)}>解除</button>
        </span>
      </label>
    )
  }

  const choices = field.searchPolicy === 'equals'
    ? [{ id: 'true', label: 'はい' }, { id: 'false', label: 'いいえ' }]
    : field.options ?? []
  const selected = condition?.op === 'anyOf' ? condition.value : condition?.op === 'equals' ? [String(condition.value)] : []
  return (
    <div className="vc-chips" role="group" aria-label={field.label}>
        {choices.map(o => {
          const on = selected.includes(o.id)
          return (
            <button key={o.id} type="button" className="vc-chip" aria-pressed={on}
              onClick={() => {
                if (field.searchPolicy === 'equals') onChange(on ? null : { fieldId: field.id, op: 'equals', value: o.id === 'true' })
                else onChange({ fieldId: field.id, op: 'anyOf', value: on ? selected.filter(v => v !== o.id) : [...selected, o.id] })
              }}>
              {o.label}
            </button>
          )
        })}
    </div>
  )
}

/** かけた条件を一言で表す。かけていなければ空文字 */
function describe(field: Field, c: SearchCondition | undefined): string {
  if (!c || !isActiveCondition(c)) return ''
  if (c.op === 'range') return `${c.min}${field.unit ?? ''}以上`
  if (c.op === 'equals') return c.value ? 'はい' : 'いいえ'
  if (c.op === 'anyOf') return c.value.map(v => field.options?.find(o => o.id === v)?.label ?? v).join('、')
  return c.value
}

type FacetGroup = { title: string; fields: Field[] }

/** 条件の一覧。項目名を押すと、その項目の選び方が開く */
function Facets({ groups, note, conditions, onChange }: {
  groups: FacetGroup[]
  note: string
  conditions: Record<string, SearchCondition>
  onChange: (fieldId: string, c: SearchCondition | null) => void
}) {
  const [openId, setOpenId] = useState<string | null>(null)
  return (
    <div className="vc-stack" style={{ gap: 10 }}>
      {groups.map(g => (
        <div key={g.title} role="group" aria-label={g.title}>
          <span className="vc-label">{g.title}</span>
          {g.fields.map(f => (
            <div key={f.id} className="vc-facet">
              <button type="button" className="vc-facet-name" aria-expanded={openId === f.id} onClick={() => setOpenId(openId === f.id ? null : f.id)}>
                <span>{f.label}</span>
                <small>{describe(f, conditions[f.id])}</small>
              </button>
              {openId === f.id && <Filter field={f} condition={conditions[f.id]} onChange={c => onChange(f.id, c)} />}
            </div>
          ))}
        </div>
      ))}
      {note && <p className="vc-hint">{note}</p>}
      <p className="vc-hint">未回答の人は、条件をかけると表示されません。</p>
    </div>
  )
}

/**
 * 「すべて › 界隈 › テンプレート」を掘り下げる検索。どの段で止めても検索できる。
 * 絞り込める項目は、いまいる段で決まる。
 */
export default function SearchPanel({ fixedCommunityId, initialCommunityId = null }: {
  fixedCommunityId?: string
  initialCommunityId?: string | null
}) {
  const data = useBeta()
  const { catalog, cards } = data
  const [keyword, setKeyword] = useState('')
  const [picked, setPicked] = useState<string | null>(initialCommunityId)
  const [template, setTemplate] = useState<string | null>(null)
  const [conditions, setConditions] = useState<Record<string, SearchCondition>>({})
  const [sheet, setSheet] = useState(false)

  const communityId = fixedCommunityId ?? picked
  const community = catalog.communities.find(c => c.id === communityId)
  const templates = CARD_DESIGNS.filter(d => communityId !== null && d.communityId === communityId)
  const design = templates.find(d => d.id === template)
  const templateItems = design ? designItems(design) : null
  const filters = filterableFields(catalog, communityId, templateItems)
  const shared = filterableFields(catalog, communityId)
  // 画面に出ていない条件は結果に影響させない
  const applied = filters.filter(f => describe(f, conditions[f.id]))
  const lookup = { itemsOf: (c: Card) => cardItems(data, c.id), templateOf: (c: Card) => getPresentation(data, c.id, 'card').designId ?? '' }
  const countIn = (community: string, templateId: string | null) =>
    searchCards(cards, catalog, { keyword: '', communityId: community, templateId, conditions: [] }, lookup).total
  const result = searchCards(cards, catalog,
    { keyword, communityId, templateId: design?.id ?? null, conditions: applied.map(f => conditions[f.id]) }, lookup, templateItems)

  const go = (community: string | null, templateId: string | null) => { setPicked(community); setTemplate(templateId) }
  const path = [
    ...(fixedCommunityId ? [] : [{ label: 'すべての界隈', to: () => go(null, null) }]),
    ...(community ? [{ label: community.label, to: () => go(community.id, null) }] : []),
    ...(design ? [{ label: design.label, to: () => {} }] : []),
  ]
  const change = (fieldId: string, c: SearchCondition | null) => setConditions(prev => {
    const next = { ...prev }
    if (c) next[fieldId] = c
    else delete next[fieldId]
    return next
  })

  const added = design ? filters.filter(f => !shared.some(x => x.id === f.id)) : []
  const missing = design ? shared.filter(f => !filters.some(x => x.id === f.id)) : []
  const groups = [
    { title: `界隈検索：${community?.label}`, fields: filters.filter(f => !added.includes(f)) },
    { title: `テンプレート検索：${design?.label}`, fields: added },
  ].filter(g => g.fields.length > 0)
  const facets = (
    <Facets key={`${communityId}/${design?.id}`} groups={groups} conditions={conditions} onChange={change}
      note={missing.length ? `${design?.label} にない項目: ${missing.map(f => f.label).join('、')}` : ''} />
  )

  return (
    <div className="vc-stack">
      <input className="vc-input" type="search" aria-label="キーワード" placeholder="名前・ひとこと・好きなもの" value={keyword}
        onChange={e => setKeyword(e.target.value)} />

      {/* いちばん上の段では戻る先がないので出さない */}
      {path.length > 1 && <nav className="vc-path" aria-label="さがす範囲">
        {path.map((p, i) => (
          <span key={p.label}>
            {i > 0 && <span aria-hidden>›</span>}
            {i === path.length - 1
              ? <b aria-current="true">{p.label}</b>
              : <button type="button" onClick={p.to}>{p.label}</button>}
          </span>
        ))}
      </nav>}

      {!community && (
        <LevelPicker title="界隈検索" onPick={id => go(id, null)}
          choices={catalog.communities.filter(c => c.lifecycle === 'active').map(c => ({ id: c.id, label: `${c.emoji} ${c.label}`, cards: countIn(c.id, null) }))} />
      )}
      {community && !design && templates.length > 0 && (
        <LevelPicker title="テンプレート検索" onPick={id => go(community.id, id)}
          choices={templates.map(t => ({ id: t.id, label: t.label, sampleImage: t.sampleImage, cards: countIn(community.id, t.id) }))} />
      )}

      <div className="vc-find" data-facets={groups.length > 0}>
        {groups.length > 0 && <aside className="vc-find-side vc-panel" aria-label="絞り込み">{facets}</aside>}
        <div className="vc-stack">
          <div className="vc-row">
            <p className="vc-hint" role="status">{result.total}件</p>
            {groups.length > 0 && (
              <button type="button" className="vc-btn vc-btn-sm vc-find-open" aria-haspopup="dialog" onClick={() => setSheet(true)}>
                絞り込み{applied.length > 0 && ` ${applied.length}`}
              </button>
            )}
            {applied.map(f => (
              <button key={f.id} type="button" className="vc-chip" aria-pressed="true" aria-label={`${f.label} の条件を外す`} onClick={() => change(f.id, null)}>
                {f.label}: {describe(f, conditions[f.id])} ✕
              </button>
            ))}
            {applied.length > 1 && <button type="button" className="vc-btn vc-btn-ghost vc-btn-sm" onClick={() => setConditions({})}>すべて外す</button>}
          </div>
          {result.total === 0 && <p className="vc-panel">当てはまる人がいません。条件を減らしてみてください。</p>}
          <div className="vc-results">
            {result.cards.map(p => <ResultCard key={p.id} card={p} />)}
          </div>
        </div>
      </div>

      <Dialog open={sheet} onClose={() => setSheet(false)} title="絞り込み">
        {sheet && (
          <>
            <div className="vc-pick-scroll">{facets}</div>
            <button type="button" className="vc-btn vc-btn-primary" onClick={() => setSheet(false)}>{result.total}件を見る</button>
          </>
        )}
      </Dialog>
    </div>
  )
}
