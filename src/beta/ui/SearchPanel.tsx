'use client'

import { useState } from 'react'
import { CARD_DESIGNS, designItems } from '../card/designs'
import type { Field, SearchCondition } from '../contracts'
import { filterableFields, isActiveCondition, searchCards } from '../domain/search'
import { cardItems, getPresentation, useBeta } from '../store/store'
import { ResultCard } from './parts'

function Choice({ label, options, value, onChange }: {
  label: string
  options: { id: string; label: string }[]
  value: string | null
  onChange: (id: string | null) => void
}) {
  return (
    <div role="group" aria-label={label}>
      <span className="vc-label">{label}</span>
      <div className="vc-chips">
        {[{ id: null, label: 'すべて' }, ...options].map(o => (
          <button key={o.id ?? ''} type="button" className="vc-chip" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function Filter({ field, condition, onChange }: {
  field: Field
  condition: SearchCondition | undefined
  onChange: (c: SearchCondition | null) => void
}) {
  if (field.searchPolicy === 'range') {
    const min = condition?.op === 'range' ? condition.min : undefined
    return (
      <label>
        <span className="vc-label">{field.label}（{min === undefined ? '指定なし' : `${min}${field.unit ?? ''}以上`}）</span>
        <span className="vc-row">
          <input type="range" className="vc-range" min={field.constraints?.min ?? 0} max={field.constraints?.max ?? 100}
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
    <div role="group" aria-label={field.label}>
      <span className="vc-label">{field.label}</span>
      <div className="vc-chips">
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
    </div>
  )
}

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
  const [open, setOpen] = useState(false)

  const communityId = fixedCommunityId ?? picked
  const templates = CARD_DESIGNS.filter(d => communityId !== null && d.communityId === communityId)
  const design = templates.find(d => d.id === template)
  const templateItems = design ? designItems(design) : null
  const filters = filterableFields(catalog, communityId, templateItems)
  // 画面に出ていない条件は結果に影響させない
  const active = filters.map(f => conditions[f.id]).filter(c => c && isActiveCondition(c))
  const result = searchCards(
    cards,
    catalog,
    { keyword, communityId, templateId: design?.id ?? null, conditions: active },
    { itemsOf: c => cardItems(data, c.id), templateOf: c => getPresentation(data, c.id, 'card').designId ?? '' },
    templateItems,
  )

  return (
    <div className="vc-stack">
      <input className="vc-input" type="search" aria-label="キーワード" placeholder="名前・ひとこと・好きなもの" value={keyword}
        onChange={e => setKeyword(e.target.value)} />

      {!fixedCommunityId && (
        <Choice label="界隈" value={picked}
          options={catalog.communities.filter(c => c.lifecycle === 'active').map(c => ({ id: c.id, label: `${c.emoji} ${c.label}` }))}
          onChange={id => { setPicked(id); setTemplate(null) }} />
      )}
      {templates.length > 0 && <Choice label="テンプレート" value={design?.id ?? null} options={templates} onChange={setTemplate} />}

      {filters.length > 0 ? (
        <div>
          <button type="button" className="vc-btn vc-btn-sm" aria-expanded={open} onClick={() => setOpen(!open)}>
            条件でしぼる{active.length > 0 && `（${active.length}）`}
          </button>
        </div>
      ) : !communityId && <p className="vc-hint">界隈を選ぶと、条件でしぼれます。</p>}
      {open && filters.length > 0 && (
        <div className="vc-panel vc-stack">
          {filters.map(field => (
            <Filter key={field.id} field={field} condition={conditions[field.id]}
              onChange={c => setConditions(prev => {
                const next = { ...prev }
                if (c) next[field.id] = c
                else delete next[field.id]
                return next
              })} />
          ))}
          <p className="vc-hint">条件はすべて満たす人を表示します。未回答・非公開の人は含まれません。</p>
          <div><button type="button" className="vc-btn vc-btn-ghost vc-btn-sm" onClick={() => setConditions({})}>条件をクリア</button></div>
        </div>
      )}

      <p className="vc-hint" role="status">{result.total}件</p>
      {result.total === 0 && <p className="vc-panel">当てはまる人がいません。条件を減らしてみてください。</p>}
      <div className="vc-results">
        {result.cards.map(p => <ResultCard key={p.id} card={p} />)}
      </div>
    </div>
  )
}
