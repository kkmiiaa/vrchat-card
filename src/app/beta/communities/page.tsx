'use client'

import { toPublicProfile } from '@/beta/domain/search'
import { useBeta } from '@/beta/store/store'
import { CommunityTile } from '@/beta/ui/parts'

export default function CommunitiesPage() {
  const { catalog, profiles } = useBeta()
  const published = profiles.map(toPublicProfile).filter(p => p !== null)
  return (
    <div className="vc-stack">
      <h1 className="vc-h1">界隈</h1>
      <p className="vc-lead">ひとつのプロフィールで、いくつの界隈にも参加できます。</p>
      <div className="vc-grid">
        {catalog.communities.filter(c => c.lifecycle === 'active').map(c => (
          <CommunityTile key={c.id} community={c} count={published.filter(p => p.communityIds.includes(c.id)).length} />
        ))}
      </div>
    </div>
  )
}
