'use client'

import { useState } from 'react'
import { CARD_DESIGNS, designItems } from '../card/designs'
import type { Field, SearchCondition } from '../contracts'
import { filterableFields, isActiveCondition, searchCards } from '../domain/search'
import type { Items } from '../domain/search'
import { cardItems, getPresentation, useBeta } from '../store/store'
import { ResultCard } from './parts'

/** 左右キーでも移れるタブ。null は「すべて」 */
function Tabs({ label, className, options, value, onChange }: {
  label: string
  className: string
  options: { id: string | null; label: string; note?: string }[]
  value: string | null
  onChange: (id: string | null) => void
}) {
  return (
    <div className={className} role="tablist" aria-label={label}
      onKeyDown={e => {
        const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
        if (!step) return
        e.preventDefault()
        const next = (options.findIndex(o => o.id === value) + step + options.length) % options.length
        onChange(options[next].id)
        e.currentTarget.querySelectorAll('button')[next].focus()
      }}>
      {options.map(o => (
        <button key={o.id ?? ''} type="button" role="tab" aria-selected={value === o.id} tabIndex={value === o.id ? 0 : -1}
          onClick={() => onChange(o.id)}>
          {o.label}{o.note && <small>{o.note}</small>}
        </button>
      ))}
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

/** しぼれる項目の一覧。押すと、その項目の選択肢が下に開く */
function FilterNames({ title, fields, conditions, openId, onOpen }: {
  title: string
  fields: Field[]
  conditions: Record<string, SearchCondition>
  openId: string | null
  onOpen: (id: string | null) => void
}) {
  return (
    <div role="group" aria-label={title}>
      <span className="vc-label">{title}（{fields.length}）</span>
      <div className="vc-chips">
        {fields.map(f => {
          const c = conditions[f.id]
          return (
            <button key={f.id} type="button" className="vc-pill" aria-expanded={openId === f.id}
              data-on={!!c && isActiveCondition(c)} onClick={() => onOpen(openId === f.id ? null : f.id)}>
              {f.label}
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
  const [openId, setOpenId] = useState<string | null>(null)

  const communityId = fixedCommunityId ?? picked
  const community = catalog.communities.find(c => c.id === communityId)
  const templates = CARD_DESIGNS.filter(d => communityId !== null && d.communityId === communityId)
  const design = templates.find(d => d.id === template)
  const templateItems = design ? designItems(design) : null
  const filters = filterableFields(catalog, communityId, templateItems)
  const shared = filterableFields(catalog, communityId)
  const common = filters.filter(f => shared.some(x => x.id === f.id))
  const own = filters.filter(f => !common.includes(f))
  const missing = shared.filter(f => !filters.some(x => x.id === f.id))
  const opened = filters.find(f => f.id === openId)
  const addedBy = (items: Items) => filterableFields(catalog, communityId, items).filter(f => !shared.some(x => x.id === f.id)).length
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

      {/* 界隈のタブと、その中のテンプレートのタブ */}
      <div>
        {!fixedCommunityId && (
          <Tabs label="界隈" className="vc-tabs" value={picked}
            options={[{ id: null, label: 'すべて' }, ...catalog.communities.filter(c => c.lifecycle === 'active').map(c => ({ id: c.id, label: `${c.emoji} ${c.label}` }))]}
            onChange={id => { setPicked(id); setTemplate(null); setOpenId(null) }} />
        )}
        <div className="vc-tabpanel vc-stack" data-joined={!fixedCommunityId}>
          {!community && <p className="vc-hint">すべてのカードから文字で探します。界隈のタブを選ぶと、項目でしぼれます。</p>}
          {community && (
            <>
              <FilterNames title={`${community.label} の項目`} fields={common} conditions={conditions} openId={openId} onOpen={setOpenId} />
              {templates.length > 0 && (
                <div className="vc-addon" role="group" aria-label="テンプレート">
                  <span className="vc-label">テンプレートでもしぼる <small>任意</small></span>
                  <div className="vc-chips">
                    {templates.map(t => {
                      const on = design?.id === t.id
                      return (
                        <button key={t.id} type="button" className="vc-chip" aria-pressed={on} onClick={() => setTemplate(on ? null : t.id)}>
                          {on ? '✓' : '＋'} {t.label}<small className="vc-chip-note">項目+{addedBy(designItems(t))}</small>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
              {design && own.length > 0 && (
                <FilterNames title={`${design.label} で増える項目`} fields={own} conditions={conditions} openId={openId} onOpen={setOpenId} />
              )}
              {design && missing.length > 0 && <p className="vc-hint">{design.label} にない項目: {missing.map(f => f.label).join('、')}</p>}
              {opened && (
                <div className="vc-panel">
                  <Filter field={opened} condition={conditions[opened.id]}
                    onChange={c => setConditions(prev => {
                      const next = { ...prev }
                      if (c) next[opened.id] = c
                      else delete next[opened.id]
                      return next
                    })} />
                </div>
              )}
              {active.length > 0 && (
                <div className="vc-row">
                  <span className="vc-hint">選んだ条件をすべて満たす人を表示中。未回答の人は含まれません。</span>
                  <button type="button" className="vc-btn vc-btn-ghost vc-btn-sm" onClick={() => setConditions({})}>条件をクリア</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <p className="vc-hint" role="status">{result.total}件</p>
      {result.total === 0 && <p className="vc-panel">当てはまる人がいません。条件を減らしてみてください。</p>}
      <div className="vc-results">
        {result.cards.map(p => <ResultCard key={p.id} card={p} />)}
      </div>
    </div>
  )
}
