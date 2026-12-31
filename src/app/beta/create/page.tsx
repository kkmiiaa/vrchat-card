'use client'

/* eslint-disable @next/next/no-img-element */
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import type { Community } from '@/beta/contracts'
import { MOCK_ACCOUNT_ID } from '@/beta/data/seed'
import { STANDARD_DESIGN_ID, designById, designsFor, type CardDesign } from '@/beta/card/designs'
import { publicCard, randomHandle, useBeta } from '@/beta/store/store'
import CardPreview from '@/beta/ui/CardPreview'

/** 界隈を選ぶか、今あるカードを複製すると下書きができて入力画面に移る。テンプレートは入力画面で選ぶ。同じ界隈でも何枚でも作れる */
export default function CreatePage() {
  const data = useBeta()
  const { catalog, cards, actions } = data
  const [duplicating, setDuplicating] = useState(false)
  const router = useRouter()
  const params = useSearchParams()
  const mine = cards.filter(p => p.accountId === MOCK_ACCOUNT_ID)
  const [copyFrom, setCopyFrom] = useState(params.get('copy') ?? '')
  const preset = params.get('community')
  // 界隈のページから来たときは、その界隈を先頭にする
  const communities = catalog.communities.filter(c => c.lifecycle === 'active').sort((a, b) => Number(b.slug === preset) - Number(a.slug === preset))

  const create = (design: CardDesign, community: Community | null) => {
    const base = community ? `${community.label}用` : '界隈を選ばないカード'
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

  return (
    <div className="vc-stack" style={{ maxWidth: 960, margin: '0 auto' }}>
      {mine.length > 0 && (
        <div className="vc-modes" role="tablist" aria-label="作り方" style={{ width: 'min(100%, 420px)' }}>
          {([[false, '新しく作る', '界隈を選んで始める'], [true, 'カードを複製', '内容も見た目もそのまま']] as const).map(([value, label, note]) => (
            <button key={label} type="button" role="tab" aria-selected={duplicating === value} onClick={() => setDuplicating(value)}>
              <b>{label}</b><span>{note}</span>
            </button>
          ))}
        </div>
      )}
      {duplicating ? (
        <>
          <h1 className="vc-h1">どのカードを複製しますか？</h1>
          <p className="vc-lead">選ぶと、同じ内容の下書きができて入力に進みます。元のカードとは連動しません。</p>
          <div className="vc-picks">
            {mine.map(card => (
              <button key={card.id} type="button" className="vc-pick" aria-label={card.internalName} onClick={() => router.push(`/beta/edit/${actions.duplicateCard(card.id)}`)}>
                <span aria-hidden style={{ display: 'block', pointerEvents: 'none' }}>
                  <CardPreview card={card} values={publicCard(data, { ...card, status: 'published' })!.values} />
                </span>
                <strong>{card.internalName}</strong>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <h1 className="vc-h1">どの界隈で使いますか？</h1>
          <p className="vc-lead">選ぶと入力に進みます。テンプレートは次の画面で選べます。同じ界隈でも何枚でも作れます。</p>
          <div className="vc-picks">
            {communities.map(c => {
              const sample = designsFor(c.id)[0].sampleImage ?? c.sampleImage
              return (
                <button key={c.id} type="button" className="vc-pick" aria-current={c.slug === preset || undefined} onClick={() => create(designsFor(c.id)[0], c)}>
                  {sample && <img src={sample} alt="" width={600} height={338} />}
                  <strong><span aria-hidden>{c.emoji}</span> {c.label}</strong>
                  <span>{c.tagline}</span>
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
          <button type="button" className="vc-btn vc-btn-ghost" onClick={() => create(designById(STANDARD_DESIGN_ID), null)}>界隈を選ばずに作る</button>
        </>
      )}
    </div>
  )
}
