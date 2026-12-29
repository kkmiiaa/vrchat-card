'use client'

import Link from 'next/link'
import { use } from 'react'
import { MOCK_ACCOUNT_ID } from '@/beta/data/seed'
import { toPublicProfile } from '@/beta/domain/search'
import { getPresentation, useBeta } from '@/beta/store/store'
import { ProfileWebView, themeStyle } from '@/beta/ui/ProfileView'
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

  const presentation = getPresentation(data, profile.id, 'web')
  return (
    <div style={{ ...themeStyle(presentation.theme), background: 'var(--p-bg)', minHeight: '100dvh' }}>
      {owner && (
        <div className="vc-banner vc-row" style={{ justifyContent: 'center' }}>
          {profile.status === 'draft' ? '下書きのプレビューです。他の人には見えません。' : 'あなたの公開ページです。'}
          <Link href={`/beta/edit/${profile.id}`} className="vc-btn vc-btn-sm">編集する</Link>
        </div>
      )}
      <div style={{ maxWidth: 560, margin: '0 auto' }}>
        {/* 背景は外側で全面に敷く */}
        <ProfileWebView catalog={data.catalog} values={shown.values} communityIds={shown.communityIds}
          presentation={{ ...presentation, theme: { ...presentation.theme, background: 'transparent' } }} handle={profile.handle} />
        <div className="vc-stack" style={{ padding: '0 16px 40px', alignItems: 'center' }}>
          {profile.status === 'published' && <div className="vc-row"><ShareButtons handle={profile.handle} /></div>}
          <Link href="/beta/create" className="vc-btn">自分のプロフィールを作る</Link>
          <Link href="/beta" style={{ fontSize: 12, color: 'var(--p-sub)', fontWeight: 900 }}>vaacard</Link>
        </div>
      </div>
    </div>
  )
}
