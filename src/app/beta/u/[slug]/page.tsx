'use client'

/** その人のページ。公開して一覧に載せたカードを並べる（現行の `/u/[slug]` の役割）。 */
import Link from 'next/link'
import { use } from 'react'
import { MOCK_ACCOUNT_ID } from '@/beta/data/seed'
import { toPublicCard } from '@/beta/domain/search'
import { useBeta } from '@/beta/store/store'
import { ResultCard } from '@/beta/ui/parts'

export default function ProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params)
  const data = useBeta()
  const profile = data.profiles.find(p => p.slug === slug)

  if (!profile) {
    return (
      <div className="vc-stack">
        <h1 className="vc-h1">プロフィールが見つかりません</h1>
        <div><Link href="/beta" className="vc-btn">トップへ</Link></div>
      </div>
    )
  }

  const owner = profile.accountId === MOCK_ACCOUNT_ID
  // 本人以外には、公開して一覧に載せたカードだけを出す
  const cards = data.cards
    .filter(c => c.accountId === profile.accountId)
    .map(toPublicCard)
    .flatMap(c => (c && c.listed ? [c] : []))
  const links = profile.links.filter(url => /^https?:\/\//i.test(url))

  return (
    <div className="vc-stack">
      <header className="vc-stack" style={{ alignItems: 'center', textAlign: 'center', gap: 6 }}>
        <h1 className="vc-h1">{profile.displayName}</h1>
        <p className="vc-hint">@{profile.slug}</p>
        {profile.bio && <p className="vc-lead" style={{ whiteSpace: 'pre-wrap' }}>{profile.bio}</p>}
        {links.map(url => (
          <a key={url} href={url} target="_blank" rel="noopener noreferrer nofollow" className="vc-btn vc-btn-sm">{url.replace(/^https?:\/\//i, '')}</a>
        ))}
        {owner && <Link href="/beta/me" className="vc-btn vc-btn-sm">編集する</Link>}
      </header>
      {cards.length === 0 && <p className="vc-panel">公開しているカードはありません。</p>}
      <div className="vc-grid">
        {cards.map(c => <ResultCard key={c.id} card={c} />)}
      </div>
    </div>
  )
}
