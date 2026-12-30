'use client'

/* eslint-disable @next/next/no-img-element */
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import type { Community } from '@/beta/contracts'
import { MOCK_ACCOUNT_ID } from '@/beta/data/seed'
import { STANDARD_DESIGN_ID, designById, designsFor, templateLabel, type CardDesign } from '@/beta/card/designs'
import { randomHandle, useBeta } from '@/beta/store/store'

/**
 * 界隈を選び、その中のテンプレートを選ぶ。聞かれる項目はテンプレートで決まる。同じ界隈でも何枚でも作れる。
 * 選んだ界隈は URL に持たせ、ブラウザの「戻る」で前の段に戻れるようにする。
 */
export default function CreatePage() {
  const { catalog, cards, actions } = useBeta()
  const router = useRouter()
  const params = useSearchParams()
  const mine = cards.filter(p => p.accountId === MOCK_ACCOUNT_ID)
  const [copyFrom, setCopyFrom] = useState(params.get('copy') ?? '')
  const communities = catalog.communities.filter(c => c.lifecycle === 'active')
  const community = communities.find(c => c.slug === params.get('community'))
  const href = (slug: string | null) => {
    const query = new URLSearchParams()
    if (slug) query.set('community', slug)
    if (copyFrom) query.set('copy', copyFrom)
    return query.size ? `/beta/create?${query}` : '/beta/create'
  }

  const create = (design: CardDesign, target: Community | null) => {
    const base = templateLabel(design, target)
    const names = new Set(mine.map(c => c.internalName))
    let internalName = base
    for (let n = 2; names.has(internalName); n++) internalName = `${base} ${n}`
    const id = actions.createCard({
      handle: randomHandle(),
      internalName,
      communityId: target?.id ?? null,
      designId: design.id,
      copyFrom: copyFrom || undefined,
    })
    router.push(`/beta/edit/${id}`)
  }

  return (
    <div className="vc-stack" style={{ maxWidth: 960, margin: '0 auto' }}>
      <p className="vc-hint">ステップ {community ? 2 : 1} / 2</p>
      {!community ? (
        <>
          <h1 className="vc-h1">どの界隈で使いますか？</h1>
          <p className="vc-lead">同じ界隈でも、カードは何枚でも作れます。</p>
          <div className="vc-picks">
            {communities.map(c => {
              const sample = designsFor(c.id)[0].sampleImage ?? c.sampleImage
              return (
                <Link key={c.id} href={href(c.slug)} className="vc-pick">
                  {sample && <img src={sample} alt="" width={600} height={338} />}
                  <strong><span aria-hidden>{c.emoji}</span> {c.label}</strong>
                  <span>{c.tagline}</span>
                </Link>
              )
            })}
          </div>
          <button type="button" className="vc-btn vc-btn-ghost" onClick={() => create(designById(STANDARD_DESIGN_ID), null)}>界隈を選ばずに作る</button>
        </>
      ) : (
        <>
          <h1 className="vc-h1">{community.label} のどのカードを作りますか？</h1>
          <p className="vc-lead">テンプレートを選ぶと、そのカードに必要な項目だけを聞きます。</p>
          <div className="vc-picks">
            {designsFor(community.id).map(design => {
              const sample = design.sampleImage ?? community.sampleImage
              return (
                <button key={design.id} type="button" className="vc-pick" onClick={() => create(design, community)}>
                  {sample && <img src={sample} alt="" width={600} height={338} />}
                  <strong>{templateLabel(design, community)}</strong>
                  <span>{design.description}</span>
                </button>
              )
            })}
          </div>
          {mine.length > 0 && (
            <div>
              <label className="vc-label" htmlFor="copy">内容を引き継ぐカード</label>
              <select id="copy" className="vc-input" value={copyFrom} onChange={e => setCopyFrom(e.target.value)}>
                <option value="">引き継がない</option>
                {mine.map(c => <option key={c.id} value={c.id}>{c.internalName}</option>)}
              </select>
              <p className="vc-hint">名前・アイコン・自己紹介・SNS などの共通の項目を写します。写した後は連動しません。</p>
            </div>
          )}
          <Link href={href(null)} className="vc-btn vc-btn-ghost">界隈を選び直す</Link>
        </>
      )}
    </div>
  )
}
