'use client'

/** 保存と公開。入力のどこにいても押せる位置に置く */
import Link from 'next/link'
import { useState } from 'react'
import { toPng } from 'html-to-image'
import type { Card } from '../../contracts'
import { CARD_SIZE } from '../../card/CardArtwork'
import { useBeta } from '../../store/store'
import { Dialog } from '../parts'
import ShareButtons from '../ShareButtons'

type Props = {
  card: Card
  cardRef: React.RefObject<HTMLDivElement | null>
  overflow: boolean
}

export default function CardActions({ card, cardRef, overflow }: Props) {
  const { catalog, actions } = useBeta()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const published = card.status === 'published'
  const title = catalog.fields.find(f => f.role === 'title')
  const named = !!title && card.values[title.id]?.answer.state === 'answered'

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
      <p className="vc-hint">画像には公開する項目だけが入ります。保存した画像は回収できません。</p>

      <Dialog open={open} onClose={() => setOpen(false)} title={published ? '公開中のカード' : 'カードを公開しますか？'}>
        <div className="vc-stack">
            <p className="vc-hint">/beta/p/{card.handle}</p>
            {published ? (
              <div className="vc-row">
                <ShareButtons handle={card.handle} />
                <Link href={`/beta/p/${card.handle}`} className="vc-btn">ページを見る</Link>
              </div>
            ) : (
              <>
                <p className="vc-hint">非公開にしている項目は出ません。</p>
                {!named && <p className="vc-error">公開するには、名前を入れてください。</p>}
                <button type="button" className="vc-btn vc-btn-primary" disabled={!named} onClick={() => actions.updateCard(card.id, { status: 'published' })}>公開する</button>
              </>
            )}
            <Link href={`/beta/edit/${card.id}?tab=publish`} className="vc-btn vc-btn-ghost" onClick={() => setOpen(false)}>公開の範囲と URL を変える</Link>
            <button type="button" className="vc-btn vc-btn-ghost" onClick={() => setOpen(false)}>閉じる</button>
        </div>
      </Dialog>
    </div>
  )
}
