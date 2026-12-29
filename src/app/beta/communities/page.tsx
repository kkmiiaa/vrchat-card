'use client'

import { useBeta, publicCard } from '@/beta/store/store'
import { CommunityTile } from '@/beta/ui/parts'

export default function CommunitiesPage() {
  const data = useBeta()
  const { catalog, cards } = data
  const published = cards.map(c => publicCard(data, c)).filter(p => p !== null)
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
