'use client'

/* eslint-disable @next/next/no-img-element */
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import type { Community } from '@/beta/contracts'
import { MOCK_ACCOUNT_ID } from '@/beta/data/seed'
import { STANDARD_DESIGN_ID, designById, templateChoices, templateLabel, type CardDesign } from '@/beta/card/designs'
import { randomHandle, useBeta } from '@/beta/store/store'

/** テンプレートを先に選ぶ。聞かれる項目はテンプレートで決まる。同じ界隈でも何枚でも作れる */
export default function CreatePage() {
  const { catalog, cards, actions } = useBeta()
  const router = useRouter()
  const params = useSearchParams()
  const mine = cards.filter(p => p.accountId === MOCK_ACCOUNT_ID)
  const [filter, setFilter] = useState(params.get('community'))
  const [copyFrom, setCopyFrom] = useState(params.get('copy') ?? '')
  const communities = catalog.communities.filter(c => c.lifecycle === 'active')
  const choices = templateChoices(communities).filter(c => !filter || c.community.slug === filter)

  const create = (design: CardDesign, community: Community | null) => {
    const base = templateLabel(design, community)
    const names = new Set(mine.map(c => c.internalName))
    let internalName = base
    for (let n = 2; names.has(internalName); n++) internalName = `${base} ${n}`
    const id = actions.createCard({
      handle: randomHandle(),
      internalName,
      communityId: community?.id ?? null,
      designId: design.id,
      copyFrom: copyFrom || undefined,
    })
    router.push(`/beta/edit/${id}`)
  }

  // 引き継ぎ元を指定して来たときは一覧の上、そうでなければ下に置く
  const fromCard = !!params.get('copy')
  const copyField = mine.length > 0 && (
        <div>
          <label className="vc-label" htmlFor="copy">内容を引き継ぐカード</label>
          <select id="copy" className="vc-input" value={copyFrom} onChange={e => setCopyFrom(e.target.value)}>
            <option value="">引き継がない</option>
            {mine.map(c => <option key={c.id} value={c.id}>{c.internalName}</option>)}
          </select>
          <p className="vc-hint">名前・アイコン・自己紹介・SNS などの共通の項目を写します。写した後は連動しません。</p>
        </div>
  )

  return (
    <div className="vc-stack" style={{ maxWidth: 960, margin: '0 auto' }}>
      <h1 className="vc-h1">どのカードを作りますか？</h1>
      <p className="vc-lead">テンプレートを選ぶと、そのカードに必要な項目だけを聞きます。何枚でも作れます。</p>
      <div className="vc-chips" role="group" aria-label="界隈でしぼる">
        <button type="button" className="vc-chip" aria-pressed={!filter} onClick={() => setFilter(null)}>すべて</button>
        {communities.map(c => (
          <button key={c.id} type="button" className="vc-chip" aria-pressed={filter === c.slug} onClick={() => setFilter(c.slug)}>
            <span aria-hidden>{c.emoji}</span> {c.label}
          </button>
        ))}
      </div>
      {fromCard && copyField}
      <div className="vc-picks">
        {choices.map(({ design, community }) => {
          const sample = design.sampleImage ?? community.sampleImage
          return (
            <button key={`${community.id}:${design.id}`} type="button" className="vc-pick" onClick={() => create(design, community)}>
              {sample && <img src={sample} alt="" width={600} height={338} />}
              <strong>{templateLabel(design, community)}</strong>
              <span><span aria-hidden>{community.emoji}</span> {community.label}</span>
            </button>
          )
        })}
      </div>
      {!fromCard && copyField}
      <button type="button" className="vc-btn vc-btn-ghost" onClick={() => create(designById(STANDARD_DESIGN_ID), null)}>界隈を選ばずに作る</button>
    </div>
  )
}
