'use client'

/** その人のページ（現行の `/u/[slug]` と同じ構成）。本人は管理し、他の人は公開カードを見る。 */
import Link from 'next/link'
import { use, useState } from 'react'
import { MOCK_ACCOUNT_ID } from '@/beta/data/seed'
import { useBeta, publicCard } from '@/beta/store/store'
import OwnerProfile from '@/beta/ui/OwnerProfile'
import CardSummary from '@/beta/ui/CardSummary'
import CardTile from '@/beta/ui/CardTile'
import ProfileDeco from '@/beta/ui/ProfileDeco'
import ProfileHeader from '@/beta/ui/ProfileHeader'
import { useCopiedToast } from '@/beta/ui/useCopiedToast'
import ViewSwitch from '@/beta/ui/ViewSwitch'

export default function ProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params)
  const data = useBeta()
  const [asVisitor, setAsVisitor] = useState(false)
  const toast = useCopiedToast()
  const bySlug = data.profiles.find(p => p.slug === slug)
  // URL の名前を変えた直後は、移動が終わるまで同じ人を出し続ける
  const [accountId] = useState(bySlug?.accountId)
  const profile = bySlug ?? data.profiles.find(p => p.accountId === accountId)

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
    .map(c => publicCard(data, c))
    .flatMap(c => (c && c.listed ? [c] : []))
  const titleField = data.catalog.fields.find(f => f.role === 'title')

  return (
    <>
      <ProfileDeco />
      <div className="vc-stage-toast" role="status" data-show={!!toast}>{toast}</div>
      <div className="vc-stack vc-profile-page">
        {owner && <ViewSwitch asVisitor={asVisitor} onChange={setAsVisitor} />}
        {owner && !asVisitor ? <OwnerProfile /> : (
          <>
            <ProfileHeader profile={profile} />
            {cards.length === 0 && <p className="vc-panel">公開しているカードはありません。</p>}
            <div className="vc-tiles">
              {cards.map((c, i) => {
                const source = data.cards.find(x => x.id === c.id)!
                const title = String((titleField && c.values[titleField.id]) ?? c.handle)
                return (
                  <article key={c.id} className="vc-tile">
                    <CardTile card={source} values={c.values} index={i} href={`/beta/p/${c.handle}`} label={`${title}のカード`}>
                      <CardSummary card={c} />
                    </CardTile>
                  </article>
                )
              })}
            </div>
          </>
        )}
      </div>
    </>
  )
}
