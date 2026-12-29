'use client'

import { toPublicCard } from '@/beta/domain/search'
import { useBeta } from '@/beta/store/store'
import { CommunityTile } from '@/beta/ui/parts'

export default function CommunitiesPage() {
  const { catalog, cards } = useBeta()
  const published = cards.map(toPublicCard).filter(p => p !== null)
  return (
    <div className="vc-stack">
      <h1 className="vc-h1">界隈</h1>
      <p className="vc-lead">カードは界隈ごとに作れます。</p>
      <div className="vc-grid">
        {catalog.communities.filter(c => c.lifecycle === 'active').map(c => (
          <CommunityTile key={c.id} community={c} count={published.filter(p => p.listed && p.communityId === c.id).length} />
        ))}
      </div>
    </div>
  )
}
