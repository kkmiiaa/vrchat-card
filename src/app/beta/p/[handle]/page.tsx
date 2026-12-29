'use client'

import Link from 'next/link'
import { use } from 'react'
import { MOCK_ACCOUNT_ID } from '@/beta/data/seed'
import { toPublicCard } from '@/beta/domain/search'
import { useBeta } from '@/beta/store/store'
import PublicCardStage from '@/beta/ui/PublicCardStage'
import ShareButtons from '@/beta/ui/ShareButtons'

export default function PublicCardPage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = use(params)
  const data = useBeta()
  const card = data.cards.find(p => p.handle === handle)
  const owner = card?.accountId === MOCK_ACCOUNT_ID
  const shown = card && toPublicCard(owner ? { ...card, status: 'published' } : card)

  if (!card || !shown) {
    return (
      <div className="vc-main vc-stack">
        <h1 className="vc-h1">カードが見つかりません</h1>
        <p className="vc-lead">非公開になったか、URLが間違っている可能性があります。</p>
        <div><Link href="/beta" className="vc-btn">トップへ</Link></div>
      </div>
    )
  }

  // 一覧に載せないカードからは、持ち主のページへたどれないようにする
  const profile = card.listed && card.status === 'published' ? data.profiles.find(p => p.accountId === card.accountId) : undefined

  const titleField = data.catalog.fields.find(f => f.role === 'title')
  const title = titleField && shown.values[titleField.id] !== undefined ? String(shown.values[titleField.id]) : null
  return (
    <div>
      {owner && (
        <div className="vc-banner vc-row" style={{ justifyContent: 'center' }}>
          {card.status === 'draft' ? '下書きのプレビューです。他の人には見えません。' : 'あなたの公開ページです。'}
          <Link href={`/beta/edit/${card.id}`} className="vc-btn vc-btn-sm">編集する</Link>
        </div>
      )}
      <PublicCardStage card={shown}>
        {view => (
          <>
            <h1 className="sr-only">{title ?? card.handle}</h1>
            {card.status === 'published' && <div className="vc-row"><ShareButtons handle={card.handle} query={view === 'web' ? '?view=web' : ''} /></div>}
            {profile && <Link href={`/beta/u/${profile.slug}`} className="vc-btn">{profile.displayName}のカード一覧</Link>}
            <Link href="/beta/create" className="vc-btn">自分のカードを作る</Link>
          </>
        )}
      </PublicCardStage>
    </div>
  )
}
