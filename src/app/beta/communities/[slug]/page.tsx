'use client'

import Link from 'next/link'
import { use } from 'react'
import { useBeta } from '@/beta/store/store'
import SearchPanel from '@/beta/ui/SearchPanel'

export default function CommunityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params)
  const { catalog } = useBeta()
  const community = catalog.communities.find(c => c.slug === slug)

  if (!community) {
    return (
      <div className="vc-stack">
        <h1 className="vc-h1">界隈が見つかりません</h1>
        <div><Link href="/beta/communities" className="vc-btn">界隈一覧へ</Link></div>
      </div>
    )
  }

  return (
    <div className="vc-stack">
      <header className="vc-panel vc-com vc-stack" style={{ '--com': community.color, gap: 8 } as React.CSSProperties}>
        <span className="vc-com-emoji" aria-hidden>{community.emoji}</span>
        <h1 className="vc-h1">{community.label}</h1>
        <p className="vc-lead">{community.tagline}</p>
        <div className="vc-row">
          <Link href={`/beta/create?community=${community.slug}`} className="vc-btn vc-btn-primary">この界隈でプロフィールを作る</Link>
          <Link href={`/beta/search?community=${community.slug}`} className="vc-btn">ほかの界隈と掛け合わせて探す</Link>
        </div>
      </header>
      <SearchPanel key={community.id} fixedCommunityId={community.id} />
    </div>
  )
}
