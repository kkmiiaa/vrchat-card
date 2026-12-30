'use client'

import { useState } from 'react'
import type { Card } from '../../contracts'
import { shrinkToDataUrl } from '../../inputs/resizeToDataUrl'
import { getPresentation, useBeta } from '../../store/store'
import { CARD_BACKGROUNDS } from '../../card/designs'

export default function DesignPane({ card, onWebLayout }: { card: Card; onWebLayout: () => void }) {
  const data = useBeta()
  const { actions } = data
  const presentation = getPresentation(data, card.id, 'card')
  const save = (patch: Partial<typeof presentation>) => actions.savePresentation({ ...presentation, ...patch })
  const [imageError, setImageError] = useState<string | null>(null)
  const upload = async (file: File) => {
    setImageError(null)
    try {
      save({ background: await shrinkToDataUrl(file, 1600) })
    } catch {
      setImageError('画像を読み込めませんでした。別の画像を選んでください。')
    }
  }

  return (
    <>
      <section className="vc-panel vc-stack">
          <h2 className="vc-h2">背景と表示</h2>
          <h3 className="vc-hint">Web の並べ方</h3>
          <div className="vc-chips" role="group" aria-label="Web の並べ方">
            {([['index', '目次つき'], ['single', '1列']] as const).map(([id, label]) => (
              <button key={id} type="button" className="vc-chip" aria-pressed={(presentation.webLayout ?? 'index') === id} onClick={() => { save({ webLayout: id }); onWebLayout() }}>{label}</button>
            ))}
          </div>
          <p className="vc-hint">並べ方の違いは、PC などの広い画面で出ます。スマホではどちらも1列です。</p>
          <h3 className="vc-hint">背景</h3>
          <div className="vc-chips" role="group" aria-label="カードの背景">
            <button type="button" className="vc-chip" aria-pressed={!presentation.background} onClick={() => save({ background: undefined })}>標準</button>
            {CARD_BACKGROUNDS.map((src, i) => (
              <button key={src} type="button" className="vc-chip" aria-label={`背景${i + 1}`} aria-pressed={presentation.background === src}
                onClick={() => save({ background: src })}
                style={{ width: 56, backgroundImage: `url(${src})`, backgroundSize: 'cover', outline: presentation.background === src ? '3px solid #00aadb' : undefined }} />
            ))}
            <label className="vc-btn vc-btn-sm">
              画像を選ぶ
              <input type="file" accept="image/*" className="vc-sr" aria-label="背景の画像を選ぶ"
                onChange={e => { const file = e.target.files?.[0]; if (file) upload(file); e.target.value = '' }} />
            </label>
          </div>
          {imageError && <p role="alert" className="vc-error">{imageError}</p>}
        </section>
    </>
  )
}

