'use client'

import { useState } from 'react'
import type { Field, SearchCondition } from '../contracts'
import { filterableFields, isActiveCondition, searchProfiles } from '../domain/search'
import { useBeta } from '../store/store'
import { ProfileResultCard } from './parts'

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

export default function SearchPanel({ fixedCommunityId, initialCommunityIds = [] }: {
  fixedCommunityId?: string
  initialCommunityIds?: string[]
}) {
  const { catalog, profiles } = useBeta()
  const [keyword, setKeyword] = useState('')
  const [picked, setPicked] = useState<string[]>(initialCommunityIds)
  const [match, setMatch] = useState<'any' | 'all'>('any')
  const [conditions, setConditions] = useState<Record<string, SearchCondition>>({})
  const [open, setOpen] = useState(false)

  const communityIds = fixedCommunityId ? [fixedCommunityId] : picked
  const filters = filterableFields(catalog, communityIds)
  // 画面に出ていない条件は結果に影響させない
  const active = filters.map(f => conditions[f.id]).filter(c => c && isActiveCondition(c))
  const result = searchProfiles(profiles, catalog, { keyword, communityIds, communityMatch: match, conditions: active })

  return (
    <div className="vc-stack">
      <input className="vc-input" type="search" aria-label="キーワード" placeholder="名前・ひとこと・好きなもの" value={keyword}
        onChange={e => setKeyword(e.target.value)} />

      {!fixedCommunityId && (
        <div className="vc-stack" style={{ gap: 8 }}>
          <div className="vc-chips" role="group" aria-label="界隈">
            {catalog.communities.filter(c => c.lifecycle === 'active').map(c => {
              const on = picked.includes(c.id)
              return (
                <button key={c.id} type="button" className="vc-chip" aria-pressed={on}
                  onClick={() => setPicked(on ? picked.filter(x => x !== c.id) : [...picked, c.id])}>
                  {c.emoji} {c.label}
                </button>
              )
            })}
          </div>
          {picked.length > 1 && (
            <label className="vc-check">
              <input type="checkbox" checked={match === 'all'} onChange={e => setMatch(e.target.checked ? 'all' : 'any')} />
              選んだ界隈すべてに所属する人だけ
            </label>
          )}
        </div>
      )}

      <div>
        <button type="button" className="vc-btn vc-btn-sm" aria-expanded={open} onClick={() => setOpen(!open)}>
          条件でしぼる{active.length > 0 && `（${active.length}）`}
        </button>
      </div>
      {open && (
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
      <div className="vc-grid">
        {result.profiles.map(p => <ProfileResultCard key={p.id} profile={p} />)}
      </div>
    </div>
  )
}
