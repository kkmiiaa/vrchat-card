'use client'

/** 保存と公開。入力のどこにいても押せる位置に置く */
import { useState } from 'react'
import { toPng } from 'html-to-image'
import type { Card } from '../../contracts'
import { CARD_SIZE } from '../../card/CardArtwork'
import ShareDialog from '../ShareDialog'

type Props = {
  card: Card
  cardRef: React.RefObject<HTMLDivElement | null>
  overflow: boolean
}

export default function CardActions({ card, cardRef, overflow }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const published = card.status === 'published'

  const download = async () => {
    if (!cardRef.current) return
    setBusy(true)
    setError(null)
    try {
      const url = await toPng(cardRef.current, { width: CARD_SIZE.width, height: cardRef.current.offsetHeight, pixelRatio: 2, cacheBust: true })
      const a = document.createElement('a')
      a.href = url
      a.download = `vaacard-${card.handle}.png`
      a.click()
    } catch {
      setError('画像を作れませんでした。もう一度お試しください。')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="vc-actions">
      {overflow && <p role="alert" className="vc-error">項目がカードに入りきりません。長い文章を短くしてください。</p>}
      {error && <p role="alert" className="vc-error">{error}</p>}
      <div className="vc-actions-buttons">
        <button type="button" className="vc-btn" disabled={overflow || busy} onClick={download}>{busy ? '作成中…' : '画像で保存'}</button>
        <button type="button" className="vc-btn vc-btn-primary" onClick={() => setOpen(true)}>{published ? '共有' : '公開'}</button>
      </div>
      <p className="vc-hint">保存した画像は、あとから回収できません。</p>

      <ShareDialog card={card} open={open} onClose={() => setOpen(false)} />
    </div>
  )
}
