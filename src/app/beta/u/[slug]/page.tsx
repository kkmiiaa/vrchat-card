'use client'

/** その人のページ（現行の `/u/[slug]` と同じ構成）。本人は管理し、他の人は公開カードを見る。 */
import Link from 'next/link'
import { use, useState } from 'react'
import { MOCK_ACCOUNT_ID } from '@/beta/data/seed'
import { useBeta, publicCard } from '@/beta/store/store'
import OwnerProfile from '@/beta/ui/OwnerProfile'
import { ResultCard } from '@/beta/ui/parts'
import ProfileHeader from '@/beta/ui/ProfileHeader'

export default function ProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params)
  const data = useBeta()
  const [asVisitor, setAsVisitor] = useState(false)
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
  if (owner && !asVisitor) return <OwnerProfile onViewAsVisitor={() => setAsVisitor(true)} />

  // 本人以外には、公開して一覧に載せたカードだけを出す
  const cards = data.cards
    .filter(c => c.accountId === profile.accountId)
    .map(c => publicCard(data, c))
    .flatMap(c => (c && c.listed ? [c] : []))

  return (
    <div className="vc-stack">
      {owner && (
        <div className="vc-panel vc-row vc-between">
          <span>他の人にはこう見えています</span>
          <button type="button" className="vc-btn vc-btn-sm" onClick={() => setAsVisitor(false)}>自分の画面に戻る</button>
        </div>
      )}
      <ProfileHeader profile={profile} />
      {cards.length === 0 && <p className="vc-panel">公開しているカードはありません。</p>}
      <div className="vc-grid">
        {cards.map(c => <ResultCard key={c.id} card={c} />)}
      </div>
    </div>
  )
}
