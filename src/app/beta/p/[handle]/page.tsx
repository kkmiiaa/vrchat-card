'use client'

import Link from 'next/link'
import { use } from 'react'
import { MOCK_ACCOUNT_ID } from '@/beta/data/seed'
import { toPublicProfile } from '@/beta/domain/search'
import { useBeta } from '@/beta/store/store'
import PublicCardStage from '@/beta/ui/PublicCardStage'
import ShareButtons from '@/beta/ui/ShareButtons'

export default function PublicProfilePage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = use(params)
  const data = useBeta()
  const profile = data.profiles.find(p => p.handle === handle)
  const owner = profile?.accountId === MOCK_ACCOUNT_ID
  const shown = profile && toPublicProfile(owner ? { ...profile, status: 'published' } : profile)

  if (!profile || !shown) {
    return (
      <div className="vc-main vc-stack">
        <h1 className="vc-h1">プロフィールが見つかりません</h1>
        <p className="vc-lead">非公開になったか、URLが間違っている可能性があります。</p>
        <div><Link href="/beta" className="vc-btn">トップへ</Link></div>
      </div>
    )
  }

  const titleField = data.catalog.fields.find(f => f.role === 'title')
  const title = titleField && shown.values[titleField.id] !== undefined ? String(shown.values[titleField.id]) : null
  return (
    <div>
      {owner && (
        <div className="vc-banner vc-row" style={{ justifyContent: 'center' }}>
          {profile.status === 'draft' ? '下書きのプレビューです。他の人には見えません。' : 'あなたの公開ページです。'}
          <Link href={`/beta/edit/${profile.id}`} className="vc-btn vc-btn-sm">編集する</Link>
        </div>
      )}
      <PublicCardStage profile={shown}>
        {view => (
          <>
            <h1 className="sr-only">{title ?? profile.handle}</h1>
            {profile.status === 'published' && <div className="vc-row"><ShareButtons handle={profile.handle} query={view === 'profile' ? '?view=profile' : ''} /></div>}
            <Link href="/beta/create" className="vc-btn">自分のプロフィールを作る</Link>
          </>
        )}
      </PublicCardStage>
    </div>
  )
}
