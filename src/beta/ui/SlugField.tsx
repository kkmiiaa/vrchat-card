'use client'

/** プロフィールの URL の名前を変える。入力の途中で URL が変わらないように、ボタンで確定する。 */
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { MOCK_ACCOUNT_ID } from '../data/seed'
import { SLUG_PATTERN } from '../domain/links'
import { useBeta } from '../store/store'

export default function SlugField() {
  const { profiles, actions } = useBeta()
  const router = useRouter()
  const current = profiles.find(p => p.accountId === MOCK_ACCOUNT_ID)!.slug
  const [slug, setSlug] = useState(current)
  const changed = slug !== current
  const error = !changed ? null
    : !SLUG_PATTERN.test(slug) ? '3〜30文字の英小文字・数字・ハイフンで入力してください。先頭にハイフンは使えません。'
    : profiles.some(p => p.slug === slug) ? 'すでに使われています。'
    : null

  return (
    <div className="vc-stack" style={{ gap: 6 }}>
      <label className="vc-label" htmlFor="me-slug">ページの URL</label>
      <div className="vc-slug">
        <span aria-hidden>/beta/u/</span>
        <input id="me-slug" className="vc-input" value={slug} maxLength={30} autoCapitalize="none" spellCheck={false}
          onChange={e => setSlug(e.target.value.toLowerCase())} />
        <button type="button" className="vc-btn vc-btn-sm" disabled={!changed || !!error}
          onClick={() => { actions.updateProfile({ slug }); router.replace(`/beta/u/${slug}`) }}>URL を変更</button>
      </div>
      {error && <p role="alert" className="vc-error">{error}</p>}
      {changed && !error && <p className="vc-hint">使えます。変更すると、前の URL では開けなくなります。</p>}
    </div>
  )
}
