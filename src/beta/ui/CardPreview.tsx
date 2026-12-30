'use client'

/** 公開ページの中身: カード。編集中のプレビューも同じ。 */
import type { CanonicalValue, Card } from '../contracts'
import CardArtwork from '../card/CardArtwork'
import { getPresentation, useBeta } from '../store/store'

type Props = {
  card: Card
  values: Record<string, CanonicalValue>
  cardRef?: React.Ref<HTMLDivElement>
  onOverflow?: (overflow: boolean) => void
}

export default function CardPreview({ card, values, cardRef, onOverflow }: Props) {
  const data = useBeta()
  return <CardArtwork catalog={data.catalog} values={values} presentation={getPresentation(data, card.id, 'card')} cardRef={cardRef} onOverflow={onOverflow} />
}
