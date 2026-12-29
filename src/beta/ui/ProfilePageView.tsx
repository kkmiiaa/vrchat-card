'use client'

/**
 * 公開ページの中身。画面の幅に合ったカードを出し、カードに載らない項目だけを下に並べる。
 * 編集中のプレビューも同じ。
 */
import { useRef } from 'react'
import type { CanonicalValue, Profile } from '../contracts'
import CardArtwork, { resolveCard, useFittingOrientation } from '../card/CardArtwork'
import { placedFieldIds } from '../card/designs'
import { getPresentation, useBeta } from '../store/store'
import { ProfileWebView } from './ProfileView'

type Props = {
  profile: Profile
  values: Record<string, CanonicalValue>
  communityIds: string[]
}

export default function ProfilePageView({ profile, values, communityIds }: Props) {
  const data = useBeta()
  const ref = useRef<HTMLDivElement>(null)
  const orientation = useFittingOrientation(ref)
  const card = { ...getPresentation(data, profile.id, 'card'), orientation }
  const web = getPresentation(data, profile.id, 'web')

  const { definition, slots } = resolveCard(data.catalog, values, card)
  const onCard = placedFieldIds(definition, slots, orientation)
  // 本人がカードで非表示にした項目も、公開している以上は下に出す
  for (const block of card.blocks) if (block.hidden) onCard.delete(block.fieldId)
  const rest = Object.fromEntries(Object.entries(values).filter(([id]) => !onCard.has(id)))
  const restFields = data.catalog.fields.filter(f => rest[f.id] !== undefined && f.role !== 'title' && f.role !== 'avatar')
  const summary = restFields.find(f => f.role === 'summary')

  return (
    <div ref={ref} className="vc-stack">
      <CardArtwork catalog={data.catalog} values={values} presentation={card} maxWidth={orientation === 'portrait' ? 480 : undefined} />
      {restFields.length > 0 && (
        <>
          <h2 className="vc-h2">カードに載っていない項目</h2>
          {summary && <p>{String(rest[summary.id])}</p>}
          {/* 背景はページ側で敷く */}
          <ProfileWebView catalog={data.catalog} values={rest} communityIds={communityIds} handle={profile.handle} header={false}
            presentation={{ ...web, theme: { ...web.theme, background: 'transparent' } }} />
        </>
      )}
    </div>
  )
}
