'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'
import { toPng } from 'html-to-image'
import type { CanonicalValue, Card } from '../../contracts'
import { shrinkToDataUrl } from '../../inputs/resizeToDataUrl'
import { getPresentation, useBeta } from '../../store/store'
import CardArtwork, { CARD_SIZE } from '../../card/CardArtwork'
import { CARD_BACKGROUNDS, designById, designItems, designsFor } from '../../card/designs'

type Props = {
  card: Card
  values: Record<string, CanonicalValue>
}

export default function DesignPane({ card, values }: Props) {
  const data = useBeta()
  const { catalog, actions } = data
  const presentation = getPresentation(data, card.id, 'card')
  const design = designById(presentation.designId)
  // 入力済みだが、このテンプレートに無いので公開されない項目
  const items = designItems(design)
  const unused = items ? catalog.fields.filter(f => card.values[f.id]?.answer.state === 'answered' && !items.has(f.id)).map(f => f.label) : []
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
      <p className="vc-hint">テンプレートを変えると、聞かれる項目と公開される項目が変わります。入力した内容は消えません。</p>

      <CardStage card={card} values={values} />

      <section className="vc-panel vc-stack">
          <div className="vc-row vc-between">
            <h2 className="vc-h2">カードのデザイン</h2>
            <Link className="vc-btn vc-btn-sm" href={`/beta/templates?card=${card.id}`}>テンプレートから選ぶ</Link>
          </div>
          <div className="vc-chips" role="group" aria-label="カードのデザイン">
            {designsFor(card.communityId).map(d => (
              <button key={d.id} type="button" className="vc-chip" aria-pressed={design.id === d.id} onClick={() => save({ designId: d.id })}>{d.label}</button>
            ))}
          </div>
          <p className="vc-hint">{design.description}</p>
          {unused.length > 0 && <p className="vc-hint">このテンプレートに無いので公開されません（入力は残ります）: {unused.join('、')}</p>}
          <h3 className="vc-hint">Web の並べ方</h3>
          <div className="vc-chips" role="group" aria-label="Web の並べ方">
            {([['index', '目次つき'], ['single', '1列']] as const).map(([id, label]) => (
              <button key={id} type="button" className="vc-chip" aria-pressed={(presentation.webLayout ?? 'index') === id} onClick={() => save({ webLayout: id })}>{label}</button>
            ))}
          </div>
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

function CardStage({ card, values }: {
  card: Card
  values: Record<string, CanonicalValue>
}) {
  const data = useBeta()
  const presentation = getPresentation(data, card.id, 'card')
  const size = CARD_SIZE
  const cardRef = useRef<HTMLDivElement>(null)
  const [overflow, setOverflow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const download = async () => {
    if (!cardRef.current) return
    setBusy(true)
    setError(null)
    try {
      const url = await toPng(cardRef.current, { width: size.width, height: cardRef.current.offsetHeight, pixelRatio: 2, cacheBust: true })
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
    <section className="vc-panel vc-stack">
      <CardArtwork catalog={data.catalog} values={values} presentation={presentation} cardRef={cardRef} onOverflow={setOverflow} />
      {overflow && (
        <p role="alert" className="vc-error">
          項目がカードに入りきりません。自己紹介などの長い文章を短くしてください。
        </p>
      )}
      {error && <p role="alert" className="vc-error">{error}</p>}
      <button type="button" className="vc-btn vc-btn-primary" disabled={overflow || busy} onClick={download}>
        {busy ? '作成中…' : '画像をダウンロード'}
      </button>
      <p className="vc-hint">画像には公開設定の項目だけが入ります。ダウンロードした画像は、あとから非公開にしても回収できません。</p>
    </section>
  )
}
