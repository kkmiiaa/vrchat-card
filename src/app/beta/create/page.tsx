'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { MOCK_ACCOUNT_ID } from '@/beta/data/seed'
import { handleError, randomHandle, useBeta } from '@/beta/store/store'

export default function CreatePage() {
  const { catalog, profiles, actions } = useBeta()
  const router = useRouter()
  const params = useSearchParams()
  const preset = catalog.communities.find(c => c.slug === params.get('community'))

  const [step, setStep] = useState<1 | 2>(1)
  const [name, setName] = useState('')
  const [handle, setHandle] = useState(randomHandle)
  const [communityIds, setCommunityIds] = useState<string[]>(preset ? [preset.id] : [])
  const error = handleError(handle, profiles)
  const mine = profiles.filter(p => p.accountId === MOCK_ACCOUNT_ID)

  const create = () => {
    const picked = catalog.communities.find(c => c.id === communityIds[0])
    const id = actions.createProfile({
      handle,
      displayName: name,
      internalName: picked ? `${picked.label}用` : `プロフィール${mine.length + 1}`,
      communityIds,
    })
    router.push(`/beta/edit/${id}`)
  }

  return (
    <div className="vc-stack" style={{ maxWidth: 560, margin: '0 auto' }}>
      <p className="vc-hint">ステップ {step} / 2</p>
      {step === 1 ? (
        <form className="vc-stack" onSubmit={e => { e.preventDefault(); if (name.trim() && !error) setStep(2) }}>
          <h1 className="vc-h1">なんて呼ばれたいですか？</h1>
          <div>
            <label className="vc-label" htmlFor="name">名前</label>
            <input id="name" className="vc-input" value={name} maxLength={30} autoFocus onChange={e => setName(e.target.value)} />
          </div>
          <div>
            <label className="vc-label" htmlFor="handle">プロフィールのURL（あとで変えられます）</label>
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
          <p className="vc-lead">選ぶと、その界隈でよく使う項目が出てきます。いくつでも、選ばなくてもOKです。</p>
          <div className="vc-grid">
            {catalog.communities.filter(c => c.lifecycle === 'active').map(c => {
              const on = communityIds.includes(c.id)
              return (
                <button key={c.id} type="button" className="vc-chip" aria-pressed={on} style={{ minHeight: 64, borderRadius: 14 }}
                  onClick={() => setCommunityIds(on ? communityIds.filter(x => x !== c.id) : [...communityIds, c.id])}>
                  {c.emoji} {c.label}
                </button>
              )
            })}
          </div>
          <button type="button" className="vc-btn vc-btn-primary" onClick={create}>
            {communityIds.length ? 'この内容で入力をはじめる' : '選ばずに入力をはじめる'}
          </button>
          <button type="button" className="vc-btn vc-btn-ghost" onClick={() => setStep(1)}>戻る</button>
        </>
      )}
    </div>
  )
}
