'use client'

import { useState } from 'react'
import type { DataTypeKey, Field, SearchPolicy } from '@/beta/contracts'
import { DATA_TYPE_LABELS, hasOptions, KEY_PATTERN, SEARCH_POLICIES, SEARCH_POLICY_LABELS, similarFields } from '@/beta/domain/catalog'
import { INPUTS } from '@/beta/inputs'
import { RENDERERS } from '@/beta/renderers'
import { useBeta } from '@/beta/store/store'
import AdminNav from '@/beta/ui/AdminNav'

const blank = (): Field => ({
  id: `f-${Date.now().toString(36)}`, key: '', version: 1, label: '', dataType: 'shortText', defaultInput: 'text', defaultRenderer: 'text',
  searchPolicy: 'none', sensitivity: 'normal', scope: 'community', role: null, lifecycle: 'active',
})

export default function FieldCatalogPage() {
  const { catalog, actions } = useBeta()
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Field | null>(null)
  const list = catalog.fields.filter(f => `${f.label} ${f.key}`.toLowerCase().includes(query.toLowerCase()))

  return (
    <div className="vc-stack">
      <h1 className="vc-h1">Fieldカタログ</h1>
      <AdminNav />
      <div className="vc-row">
        <input className="vc-input" type="search" aria-label="項目を検索" placeholder="ラベル・キーで検索" value={query} onChange={e => setQuery(e.target.value)} />
        <button type="button" className="vc-btn vc-btn-primary" onClick={() => setDraft(blank())}>項目を追加</button>
      </div>
      {draft && (
        <FieldForm key={draft.id} initial={draft} isNew={!catalog.fields.some(f => f.id === draft.id)}
          onClose={() => setDraft(null)} onSave={f => { actions.upsertField(f); setDraft(null) }} />
      )}
      <div className="vc-panel vc-table-wrap">
        <table className="vc-table">
          <thead><tr><th>ラベル / キー</th><th>型</th><th>検索</th><th>使う界隈</th><th>状態</th><th></th></tr></thead>
          <tbody>
            {list.map(f => (
              <tr key={f.id}>
                <td><b>{f.label}</b><div className="vc-hint">{f.key} v{f.version}</div></td>
                <td>{DATA_TYPE_LABELS[f.dataType]}</td>
                <td>{SEARCH_POLICY_LABELS[f.searchPolicy]}</td>
                <td>
                  {f.scope === 'common' ? '共通' : catalog.communityFields.filter(l => l.fieldId === f.id)
                    .map(l => catalog.communities.find(c => c.id === l.communityId)?.label).join('、') || '—'}
                </td>
                <td>{f.lifecycle === 'active' ? '利用中' : '廃止'}</td>
                <td><button type="button" className="vc-btn vc-btn-sm" onClick={() => setDraft(f)}>編集</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function FieldForm({ initial, isNew, onSave, onClose }: { initial: Field; isNew: boolean; onSave: (f: Field) => void; onClose: () => void }) {
  const { catalog } = useBeta()
  const [f, setF] = useState(initial)
  const [newOption, setNewOption] = useState('')
  const set = (patch: Partial<Field>) => setF(prev => ({ ...prev, ...patch }))
  const similar = isNew ? similarFields(catalog.fields, f.label, f.id) : []
  const keyError = isNew && f.key !== '' && (!KEY_PATTERN.test(f.key) ? '「界隈.項目名」の形の英小文字にしてください' : catalog.fields.some(x => x.key === f.key) ? 'このキーは使われています' : '')
  const valid = !!f.label.trim() && !!f.key && !keyError && (!hasOptions(f.dataType) || (f.options?.length ?? 0) > 0)

  return (
    <form className="vc-panel vc-stack" onSubmit={e => { e.preventDefault(); if (valid) onSave({ ...f, label: f.label.trim() }) }}>
      <h2 className="vc-h2">{isNew ? '項目を追加' : '項目を編集'}</h2>
      <label><span className="vc-label">ラベル</span>
        <input className="vc-input" value={f.label} onChange={e => set({ label: e.target.value })} />
      </label>
      {similar.length > 0 && <p className="vc-error">似た項目があります：{similar.map(s => `${s.label}（${s.key}）`).join('、')}。意味が同じなら再利用してください。</p>}
      <label><span className="vc-label">識別キー（登録後は変更できません）</span>
        <input className="vc-input" value={f.key} disabled={!isNew} placeholder="trpg.favorite_scenario" autoCapitalize="none" onChange={e => set({ key: e.target.value })} />
      </label>
      {keyError && <span className="vc-error">{keyError}</span>}
      <label><span className="vc-label">説明</span>
        <input className="vc-input" value={f.description ?? ''} onChange={e => set({ description: e.target.value || undefined })} />
      </label>
      <label><span className="vc-label">型（登録後は変更できません。意味が変わる場合は新しい項目にします）</span>
        <select className="vc-input" value={f.dataType} disabled={!isNew}
          onChange={e => {
            const dataType = e.target.value as DataTypeKey
            set({
              dataType, searchPolicy: 'none', options: undefined, unit: undefined,
              constraints: dataType === 'number' ? { min: 0, max: 100, step: 1 } : undefined,
              defaultInput: INPUTS.find(i => i.accepts.includes(dataType))!.id,
              defaultRenderer: RENDERERS.find(r => r.accepts.includes(dataType))?.key ?? 'text',
            })
          }}>
          {Object.entries(DATA_TYPE_LABELS).filter(([v]) => !isNew || v !== 'image').map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      {hasOptions(f.dataType) && (
        <div className="vc-stack" style={{ gap: 6 }}>
          <span className="vc-label">選択肢（IDは固定。表示名だけ直せます）</span>
          {(f.options ?? []).map(o => (
            <input key={o.id} className="vc-input" aria-label={`選択肢 ${o.id}`} value={o.label}
              onChange={e => set({ options: f.options!.map(x => (x.id === o.id ? { ...x, label: e.target.value } : x)) })} />
          ))}
          <div className="vc-row">
            <input className="vc-input" aria-label="新しい選択肢" value={newOption} onChange={e => setNewOption(e.target.value)} />
            <button type="button" className="vc-btn vc-btn-sm" disabled={!newOption.trim()}
              onClick={() => {
                set({ options: [...(f.options ?? []), { id: `o-${Date.now().toString(36)}`, label: newOption.trim() }] })
                setNewOption('')
              }}>選択肢を追加</button>
          </div>
        </div>
      )}
      <div className="vc-grid">
        <label><span className="vc-label">検索の意味</span>
          <select className="vc-input" value={f.searchPolicy} onChange={e => set({ searchPolicy: e.target.value as SearchPolicy })}>
            {SEARCH_POLICIES[f.dataType].map(p => <option key={p} value={p}>{SEARCH_POLICY_LABELS[p]}</option>)}
          </select>
        </label>
        <label><span className="vc-label">入力方法</span>
          <select className="vc-input" value={f.defaultInput} onChange={e => set({ defaultInput: e.target.value })}>
            {INPUTS.filter(i => i.accepts.includes(f.dataType)).map(i => <option key={i.id} value={i.id}>{i.label}</option>)}
          </select>
        </label>
        <label><span className="vc-label">標準の表現</span>
          <select className="vc-input" value={f.defaultRenderer} onChange={e => set({ defaultRenderer: e.target.value })}>
            {RENDERERS.filter(r => r.accepts.includes(f.dataType)).map(r => <option key={r.key} value={r.key}>{r.label}</option>)}
          </select>
        </label>
      </div>
      <label className="vc-check"><input type="checkbox" checked={f.scope === 'common'} onChange={e => set({ scope: e.target.checked ? 'common' : 'community' })} />すべてのプロフィールに出す共通項目</label>
      <label className="vc-check"><input type="checkbox" checked={f.sensitivity === 'sensitive'} onChange={e => set({ sensitivity: e.target.checked ? 'sensitive' : 'normal' })} />慎重に扱う項目（公開・検索を既定でオフ）</label>
      {!isNew && <label className="vc-check"><input type="checkbox" checked={f.lifecycle === 'deprecated'} onChange={e => set({ lifecycle: e.target.checked ? 'deprecated' : 'active' })} />廃止する（入力済みの値は残ります）</label>}
      <div className="vc-row">
        <button type="submit" className="vc-btn vc-btn-primary" disabled={!valid}>保存</button>
        <button type="button" className="vc-btn vc-btn-ghost" onClick={onClose}>やめる</button>
      </div>
    </form>
  )
}
