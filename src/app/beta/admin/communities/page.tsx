'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { CommunityField } from '@/beta/contracts'
import { COMMON_SECTIONS } from '@/beta/data/seed'
import { buildForm } from '@/beta/domain/form'
import { fieldCoverage, filterableFields } from '@/beta/domain/search'
import { useBeta } from '@/beta/store/store'
import AdminNav from '@/beta/ui/AdminNav'

export default function CommunityAdminPage() {
  const { catalog, profiles, actions } = useBeta()
  const [selected, setSelected] = useState(catalog.communities[0]?.id)
  const [label, setLabel] = useState('')
  const [slug, setSlug] = useState('')
  const community = catalog.communities.find(c => c.id === selected)
  const slugError = slug !== '' && (!/^[a-z0-9-]{2,30}$/.test(slug) || catalog.communities.some(c => c.slug === slug))
  const links = catalog.communityFields.filter(l => l.communityId === selected).sort((a, b) => a.priority - b.priority)
  const fieldById = (id: string) => catalog.fields.find(f => f.id === id)!

  const save = (next: CommunityField[]) =>
    actions.setCommunityFields(selected!, next.map((l, i) => ({ ...l, priority: i, filterOrder: l.filterOrder === null ? null : i })))
  const patch = (fieldId: string, p: Partial<CommunityField>) => save(links.map(l => (l.fieldId === fieldId ? { ...l, ...p } : l)))
  const move = (i: number, d: number) => {
    const next = [...links]
    const [item] = next.splice(i, 1)
    next.splice(i + d, 0, item)
    save(next)
  }

  return (
    <div className="vc-stack">
      <h1 className="vc-h1">界隈と推奨項目</h1>
      <AdminNav />

      <form className="vc-panel vc-stack"
        onSubmit={e => {
          e.preventDefault()
          if (!label.trim() || !slug || slugError) return
          const id = `c-${slug}`
          actions.upsertCommunity({ id, slug, label: label.trim(), tagline: `${label.trim()}のプロフィールを共有しよう`, emoji: '✨', color: '#00aadb', lifecycle: 'active' })
          setSelected(id)
          setLabel('')
          setSlug('')
        }}>
        <h2 className="vc-h2">新しい界隈を追加</h2>
        <p className="vc-hint">専用テンプレートは不要です。項目を選ぶだけでフォーム・ページ・検索が使えます。</p>
        <div className="vc-row">
          <input className="vc-input" aria-label="界隈の名前" placeholder="名前（例: コスプレ）" value={label} onChange={e => setLabel(e.target.value)} />
          <input className="vc-input" aria-label="界隈のURL" placeholder="URL（例: cosplay）" value={slug} autoCapitalize="none" onChange={e => setSlug(e.target.value.toLowerCase())} />
          <button type="submit" className="vc-btn vc-btn-primary" disabled={!label.trim() || !slug || slugError}>追加</button>
        </div>
        {slugError && <span className="vc-error">英小文字・数字・ハイフンで、未使用のものにしてください</span>}
      </form>

      <div className="vc-chips" role="group" aria-label="編集する界隈">
        {catalog.communities.map(c => (
          <button key={c.id} type="button" className="vc-chip" aria-pressed={c.id === selected} onClick={() => setSelected(c.id)}>{c.emoji} {c.label}</button>
        ))}
      </div>

      {community && (
        <>
          <section className="vc-panel vc-stack">
            <div className="vc-row vc-between">
              <h2 className="vc-h2">{community.label}の推奨項目</h2>
              <Link className="vc-btn vc-btn-sm" href={`/beta/communities/${community.slug}`}>界隈ページを見る</Link>
            </div>
            <label><span className="vc-label">紹介文</span>
              <input className="vc-input" value={community.tagline} onChange={e => actions.upsertCommunity({ ...community, tagline: e.target.value })} />
            </label>
            <label className="vc-label">項目を追加
              <select className="vc-input" value=""
                onChange={e => {
                  const fieldId = e.target.value
                  if (!fieldId) return
                  const searchable = !['none', 'text'].includes(fieldById(fieldId).searchPolicy)
                  save([...links, { communityId: community.id, fieldId, recommendation: 'recommended', priority: links.length, formSection: 'くわしく', filterOrder: searchable ? links.length : null }])
                }}>
                <option value="">カタログから選ぶ…</option>
                {catalog.fields.filter(f => f.lifecycle === 'active' && !links.some(l => l.fieldId === f.id)).map(f => (
                  <option key={f.id} value={f.id}>{f.label}（{f.key}）</option>
                ))}
              </select>
            </label>
            <div className="vc-table-wrap">
              <table className="vc-table">
                <thead><tr><th>項目</th><th>推奨度</th><th>フォームの見出し</th><th>絞り込み</th><th>入力率 / 検索可能率</th><th>順序</th></tr></thead>
                <tbody>
                  {links.map((link, i) => {
                    const field = fieldById(link.fieldId)
                    const cov = fieldCoverage(profiles, community.id, field.id)
                    const rate = (n: number) => (cov.total ? `${Math.round((n / cov.total) * 100)}%` : '—')
                    const filterable = !['none', 'text'].includes(field.searchPolicy)
                    return (
                      <tr key={link.fieldId}>
                        <td><b>{field.label}</b></td>
                        <td>
                          <select className="vc-input" aria-label={`${field.label}の推奨度`} value={link.recommendation}
                            onChange={e => patch(link.fieldId, { recommendation: e.target.value as CommunityField['recommendation'] })}>
                            <option value="recommended">おすすめ</option>
                            <option value="optional">任意</option>
                          </select>
                        </td>
                        <td><input className="vc-input" aria-label={`${field.label}の見出し`} value={link.formSection} onChange={e => patch(link.fieldId, { formSection: e.target.value })} /></td>
                        <td>
                          {filterable ? (
                            <label className="vc-check"><input type="checkbox" aria-label={`${field.label}を絞り込みに出す`} checked={link.filterOrder !== null} onChange={e => patch(link.fieldId, { filterOrder: e.target.checked ? i : null })} /></label>
                          ) : <span className="vc-hint">対象外</span>}
                        </td>
                        <td>{rate(cov.answered)} / {rate(cov.searchable)}<div className="vc-hint">対象 {cov.total}件</div></td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <button type="button" className="vc-btn vc-btn-sm" aria-label={`${field.label}を上へ`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                          <button type="button" className="vc-btn vc-btn-sm" aria-label={`${field.label}を下へ`} disabled={i === links.length - 1} onClick={() => move(i, 1)}>↓</button>
                          <button type="button" className="vc-btn vc-btn-sm vc-btn-danger" aria-label={`${field.label}を外す`} onClick={() => save(links.filter(l => l !== link))}>外す</button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="vc-panel vc-stack">
            <h2 className="vc-h2">利用者に出るフォーム（プレビュー）</h2>
            {buildForm(catalog, COMMON_SECTIONS, [community.id]).map(s => (
              <div key={s.label}>
                <b>{s.label}</b>
                <div className="vc-chips" style={{ gap: 4 }}>
                  {s.entries.map(e => <span key={e.field.id} className={e.recommendation === 'recommended' ? 'vc-tag vc-tag-accent' : 'vc-tag'}>{e.field.label}</span>)}
                </div>
              </div>
            ))}
            <b>絞り込み条件</b>
            <div className="vc-chips" style={{ gap: 4 }}>
              {filterableFields(catalog, [community.id]).map(f => <span key={f.id} className="vc-tag">{f.label}</span>)}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
