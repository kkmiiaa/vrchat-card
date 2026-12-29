'use client'

/** 公開ページの中身: 上にカード、下に項目を読みやすく並べる。編集中のプレビューも同じ。 */
import type { CanonicalValue, Profile } from '../contracts'
import CardArtwork from '../card/CardArtwork'
import { getPresentation, useBeta } from '../store/store'
import { ProfileWebView } from './ProfileView'

type Props = {
  profile: Profile
  values: Record<string, CanonicalValue>
  communityIds: string[]
}

export default function ProfilePageView({ profile, values, communityIds }: Props) {
  const data = useBeta()
  const card = getPresentation(data, profile.id, 'card')
  const web = getPresentation(data, profile.id, 'web')
  return (
    <div className="vc-stack">
      <CardArtwork catalog={data.catalog} values={values} presentation={card} maxWidth={card.orientation === 'portrait' ? 420 : undefined} />
      <h2 className="vc-h2">くわしいプロフィール</h2>
      {/* 背景はページ側で敷く */}
      <ProfileWebView catalog={data.catalog} values={values} communityIds={communityIds} handle={profile.handle} header={false}
        presentation={{ ...web, theme: { ...web.theme, background: 'transparent' } }} />
    </div>
  )
}
