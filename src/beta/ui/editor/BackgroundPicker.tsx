'use client'

import { useState } from 'react'
import { getComponent } from '@/blocks/registry'
import type { BackgroundValue } from '@/blocks/types'
import { translations } from '@/utils/translations'
import { getBackgroundStyle, CARD_BG_FALLBACK } from '@/utils/backgroundUtils'
import type { Card } from '../../contracts'
import { shrinkToDataUrl } from '../../inputs/resizeToDataUrl'
import { getPresentation, useBeta } from '../../store/store'
import { cardBackground } from '../../card/CardArtwork'

/** 選べる内容は現行のカードの背景と同じ部品を使う */
export default function BackgroundPicker({ card }: { card: Card }) {
  const data = useBeta()
  const presentation = getPresentation(data, card.id, 'card')
  const current = cardBackground(presentation)
  const [imageError, setImageError] = useState<string | null>(null)
  const { FormItem } = getComponent('background')!

  const save = async (next: BackgroundValue) => {
    setImageError(null)
    try {
      // 選んだ画像は、この端末に保存できる大きさに縮める
      const value = next.imageFile ? await shrinkToDataUrl(next.imageFile, 1600) : next.value
      data.actions.savePresentation({ ...presentation, background: { type: next.type, value } })
    } catch {
      setImageError('画像を読み込めませんでした。別の画像を選んでください。')
    }
  }

  return (
    <details className="vc-panel vc-bg">
      <summary>
        <span className="vc-h2">背景</span>
        <span className="vc-bg-now" aria-hidden style={{ background: getBackgroundStyle(current.type, current.value, null, CARD_BG_FALLBACK) ?? undefined }} />
        <span className="vc-bg-change">変更</span>
      </summary>
      <FormItem value={current} onChange={v => save(v as BackgroundValue)} t={translations.ja} />
      {imageError && <p role="alert" className="vc-error">{imageError}</p>}
    </details>
  )
}
