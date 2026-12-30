'use client'

/* eslint-disable @next/next/no-img-element */
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import type { Community } from '@/beta/contracts'
import { MOCK_ACCOUNT_ID } from '@/beta/data/seed'
import { randomHandle, useBeta } from '@/beta/store/store'

/** どのカードを作るかを選ぶだけ。名前は入力画面、URL は公開の画面で決める */
export default function CreatePage() {
  const { catalog, cards, actions } = useBeta()
  const router = useRouter()
  const preset = useSearchParams().get('community')
  const [copyFrom, setCopyFrom] = useState('')
  const mine = cards.filter(p => p.accountId === MOCK_ACCOUNT_ID)
  const communities = catalog.communities
    .filter(c => c.lifecycle === 'active')
    .sort((a, b) => Number(b.slug === preset) - Number(a.slug === preset))

  const create = (community: Community | null) => {
    const title = catalog.fields.find(f => f.role === 'title')
    const answer = title && mine.find(c => c.id === copyFrom)?.values[title.id]?.answer
    const id = actions.createCard({
      handle: randomHandle(),
      displayName: answer?.state === 'answered' ? String(answer.value) : '',
      internalName: community ? `${community.label}用` : `カード${mine.length + 1}`,
      communityId: community?.id ?? null,
      copyFrom: copyFrom || undefined,
    })
    router.push(`/beta/edit/${id}`)
  }

  return (
    <div className="vc-stack" style={{ maxWidth: 960, margin: '0 auto' }}>
      <h1 className="vc-h1">どのカードを作りますか？</h1>
      <p className="vc-lead">選ぶと、そのまま入力に進みます。公開するまで誰にも見えません。</p>
      <div className="vc-picks">
        {communities.map(c => (
          <button key={c.id} type="button" className="vc-pick" aria-current={c.slug === preset || undefined} onClick={() => create(c)}>
            {c.sampleImage && <img src={c.sampleImage} alt="" width={600} height={338} />}
            <strong><span aria-hidden>{c.emoji}</span> {c.label}</strong>
            <span>{c.tagline}</span>
          </button>
        ))}
      </div>
      {mine.length > 0 && (
        <div>
          <label className="vc-label" htmlFor="copy">名前とアイコンをコピーするカード</label>
          <select id="copy" className="vc-input" value={copyFrom} onChange={e => setCopyFrom(e.target.value)}>
            <option value="">コピーしない</option>
            {mine.map(c => <option key={c.id} value={c.id}>{c.internalName}</option>)}
          </select>
          <p className="vc-hint">コピーした後は連動しません。</p>
        </div>
      )}
      <button type="button" className="vc-btn vc-btn-ghost" onClick={() => create(null)}>界隈を選ばずに作る</button>
    </div>
  )
}
