'use client'

/** 公開ページの中身: カード。編集中のプレビューも同じ。 */
import type { CanonicalValue, Card } from '../contracts'
import CardArtwork from '../card/CardArtwork'
import { getPresentation, useBeta } from '../store/store'

export default function CardPreview({ card, values }: { card: Card; values: Record<string, CanonicalValue> }) {
  const data = useBeta()
  return <CardArtwork catalog={data.catalog} values={values} presentation={getPresentation(data, card.id, 'card')} />
}
