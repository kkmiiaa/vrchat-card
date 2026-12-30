'use client'

/** 入力画面の中で Web 表示を見る。全体が分かるように縮め、背景は公開ページと同じものを敷く */
import { useLayoutEffect, useRef, useState } from 'react'
import { CARD_BG_FALLBACK, getBackgroundStyle } from '@/utils/backgroundUtils'
import type { PublicCard } from '../../contracts'
import { cardBackground } from '../../card/CardArtwork'
import { getPresentation, useBeta } from '../../store/store'
import CardWebView from '../CardWebView'

/** CardWebView の最大幅 */
const WIDE = 600
/** 狭い画面での縮小率 */
const NARROW_ZOOM = 0.6

export default function WebPreview({ card }: { card: PublicCard }) {
  const data = useBeta()
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ width: number | string; zoom: number }>({ width: '100%', zoom: 1 })
  const presentation = getPresentation(data, card.id, 'card')
  const bg = cardBackground(presentation)

  useLayoutEffect(() => {
    const box = ref.current
    if (!box) return
    const measure = () => {
      const style = getComputedStyle(box)
      const inner = box.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      setSize(window.matchMedia('(max-width: 860px)').matches
        ? { width: inner / NARROW_ZOOM, zoom: NARROW_ZOOM }
        : { width: WIDE, zoom: Math.min(1, inner / WIDE) })
    }
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    measure()
    return () => observer.disconnect()
  }, [])

  return (
    <div className="vc-web-preview" ref={ref} style={{ background: getBackgroundStyle(bg.type, bg.value as string | [string, string], null, CARD_BG_FALLBACK) ?? CARD_BG_FALLBACK }}>
      <div style={{ ...size, margin: '0 auto' }}>
        <CardWebView catalog={data.catalog} card={card} presentation={presentation} />
      </div>
    </div>
  )
}
