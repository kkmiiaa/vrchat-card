'use client'

/** プロフィールのカード1枚分。枠で囲まず、カードの背景色をにじませて置く。 */
import Link from 'next/link'
import { getBackgroundStyle } from '@/utils/backgroundUtils'
import type { CanonicalValue, Card } from '../contracts'
import { cardBackground } from '../card/CardArtwork'
import { getPresentation, useBeta } from '../store/store'
import CardPreview from './CardPreview'

type Props = {
  card: Card
  values: Record<string, CanonicalValue>
  href: string
  label: string
  index: number
  children: React.ReactNode
}

export default function CardTile({ card, values, href, label, index, children }: Props) {
  const bg = cardBackground(getPresentation(useBeta(), card.id, 'card'))
  const halo = getBackgroundStyle(bg.type, bg.value as string | [string, string], null, '#e0f2fe') ?? '#e0f2fe'
  return (
    <>
      <div className="vc-tile-art stagger-item" style={{ animationDelay: `${Math.min(index * 80, 400)}ms` }}>
        <span className="vc-tile-halo" aria-hidden style={{ background: halo }} />
        <Link href={href} aria-label={label}>
          <span aria-hidden style={{ display: 'block', pointerEvents: 'none' }}>
            <CardPreview card={card} values={values} />
          </span>
        </Link>
      </div>
      <div className="vc-tile-foot">{children}</div>
    </>
  )
}
