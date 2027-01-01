'use client'

/** プロフィールのカード1枚分の中身。画像と名前・操作は、外側の .vc-tile が1つの面にまとめる。 */
import Link from 'next/link'
import type { CanonicalValue, Card } from '../contracts'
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
  return (
    <>
      <div className="vc-tile-art stagger-item" style={{ animationDelay: `${Math.min(index * 80, 400)}ms` }}>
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
