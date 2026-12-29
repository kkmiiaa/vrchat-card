'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { MOCK_ACCOUNT_ID } from '@/beta/data/seed'
import { handleError, randomHandle, useBeta } from '@/beta/store/store'

export default function CreatePage() {
  const { catalog, cards, actions } = useBeta()
  const router = useRouter()
  const params = useSearchParams()
  const preset = catalog.communities.find(c => c.slug === params.get('community'))

  const [step, setStep] = useState<1 | 2>(1)
  const [name, setName] = useState('')
  const [handle, setHandle] = useState(randomHandle)
  const [communityId, setCommunityId] = useState<string | null>(preset?.id ?? null)
  const [copyFrom, setCopyFrom] = useState('')
  const error = handleError(handle, cards)
  const mine = cards.filter(p => p.accountId === MOCK_ACCOUNT_ID)

  const create = () => {
    const picked = catalog.communities.find(c => c.id === communityId)
    const id = actions.createCard({
      handle,
      displayName: name,
      internalName: picked ? `${picked.label}用` : `カード${mine.length + 1}`,
      communityId,
      copyFrom: copyFrom || undefined,
    })
    router.push(`/beta/edit/${id}`)
  }

  return (
    <div className="vc-stack" style={{ maxWidth: 560, margin: '0 auto' }}>
      <p className="vc-hint">ステップ {step} / 2</p>
      {step === 1 ? (
        <form className="vc-stack" onSubmit={e => { e.preventDefault(); if (name.trim() && !error) setStep(2) }}>
          <h1 className="vc-h1">なんて呼ばれたいですか？</h1>
          {mine.length > 0 && (
            <div>
              <label className="vc-label" htmlFor="copy">名前とアイコンをコピーするカード</label>
              <select id="copy" className="vc-input" value={copyFrom}
                onChange={e => {
                  setCopyFrom(e.target.value)
                  const title = catalog.fields.find(f => f.role === 'title')
                  const answer = title && mine.find(c => c.id === e.target.value)?.values[title.id]?.answer
                  if (answer?.state === 'answered') setName(String(answer.value))
                }}>
                <option value="">コピーしない</option>
                {mine.map(c => <option key={c.id} value={c.id}>{c.internalName}</option>)}
              </select>
              <p className="vc-hint">コピーした後は連動しません。</p>
            </div>
          )}
          <div>
            <label className="vc-label" htmlFor="name">名前</label>
            <input id="name" className="vc-input" value={name} maxLength={30} autoFocus onChange={e => setName(e.target.value)} />
          </div>
          <div>
            <label className="vc-label" htmlFor="handle">カードのURL（あとで変えられます）</label>
            <div className="vc-affix">
              <span className="vc-hint">/beta/p/</span>
              <input id="handle" className="vc-input" value={handle} autoCapitalize="none" aria-invalid={!!error}
                onChange={e => setHandle(e.target.value.toLowerCase())} />
            </div>
            {error && <span className="vc-error">{error}</span>}
          </div>
          <button type="submit" className="vc-btn vc-btn-primary" disabled={!name.trim() || !!error}>次へ</button>
          <p className="vc-hint">この時点では下書きです。公開するまで誰にも見えません。</p>
        </form>
      ) : (
        <>
          <h1 className="vc-h1">どの界隈で使いますか？</h1>
          <p className="vc-lead">カード1枚につき1つです。選ぶと、その界隈でよく使う項目が出てきます。選ばなくてもOKです。</p>
          <div className="vc-grid">
            {catalog.communities.filter(c => c.lifecycle === 'active').map(c => {
              const on = communityId === c.id
              return (
                <button key={c.id} type="button" className="vc-chip" aria-pressed={on} style={{ minHeight: 64, borderRadius: 14 }}
                  onClick={() => setCommunityId(on ? null : c.id)}>
                  {c.emoji} {c.label}
                </button>
              )
            })}
          </div>
          <button type="button" className="vc-btn vc-btn-primary" onClick={create}>
            {communityId ? 'この内容で入力をはじめる' : '選ばずに入力をはじめる'}
          </button>
          <button type="button" className="vc-btn vc-btn-ghost" onClick={() => setStep(1)}>戻る</button>
        </>
      )}
    </div>
  )
}
