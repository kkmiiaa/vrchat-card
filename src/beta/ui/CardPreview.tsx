'use client'

/** 公開ページの中身: 画面の幅に合ったカード。編集中のプレビューも同じ。 */
import { useRef } from 'react'
import type { CanonicalValue, Card } from '../contracts'
import CardArtwork, { useFittingOrientation } from '../card/CardArtwork'
import { getPresentation, useBeta } from '../store/store'

export default function CardPreview({ card, values }: { card: Card; values: Record<string, CanonicalValue> }) {
  const data = useBeta()
  const ref = useRef<HTMLDivElement>(null)
  const orientation = useFittingOrientation(ref)
  return (
    <div ref={ref}>
      <CardArtwork catalog={data.catalog} values={values} presentation={{ ...getPresentation(data, card.id, 'card'), orientation }}
        maxWidth={orientation === 'portrait' ? 480 : undefined} />
    </div>
  )
}
