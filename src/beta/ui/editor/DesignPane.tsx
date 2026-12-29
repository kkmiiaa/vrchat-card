'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'
import { toPng } from 'html-to-image'
import type { CanonicalValue, PresentationBlock, Card, Theme } from '../../contracts'
import { THEMES } from '../../data/seed'
import { resolveBlocks } from '../../domain/presentation'
import { getPresentation, useBeta } from '../../store/store'
import { Dialog } from '../parts'
import CardArtwork, { cardSize } from '../../card/CardArtwork'
import { CARD_BACKGROUNDS, designById, designItems, designsFor, placedFieldIds, slotFieldIds } from '../../card/designs'

const FONT_LABELS: Record<Theme['font'], string> = { sans: 'ゴシック', rounded: '丸ゴシック', serif: '明朝', mono: '等幅' }

type Props = {
  card: Card
  values: Record<string, CanonicalValue>
}

export default function DesignPane({ card, values }: Props) {
  const data = useBeta()
  const { catalog, actions } = data
  const presentation = getPresentation(data, card.id, 'card')
  const design = designById(presentation.designId)
  // 固定デザインは枠の位置が決まっているので、表示の有無だけを選ぶ
  const fixed = !!design.definition
  const slotIds = new Set(slotFieldIds(design))
  const allBlocks = resolveBlocks(presentation, catalog, Object.keys(values))
  const blocks = fixed ? allBlocks.filter(b => slotIds.has(b.fieldId)) : allBlocks
  // 枠がなくて出ない項目を、縦と横のそれぞれで知らせる
  const outside = design.definition
    ? ([['landscape', '横（PC・画像）'], ['portrait', '縦（スマホ）']] as const).map(([orientation, label]) => {
        const placed = placedFieldIds(design.definition!, design.slots, orientation)
        return { label, names: catalog.fields.filter(f => values[f.id] !== undefined && !placed.has(f.id)).map(f => f.label) }
      }).filter(o => o.names.length > 0)
    : []
  // 入力済みだが、このテンプレートに無いので公開されない項目
  const items = designItems(design)
  const unused = items ? catalog.fields.filter(f => card.values[f.id]?.answer.state === 'answered' && !items.has(f.id)).map(f => f.label) : []
  // 非公開や未回答に戻した項目の並びも保持する
  const listed = new Set(blocks.map(b => b.fieldId))
  const dormant = presentation.blocks.filter(b => !listed.has(b.fieldId))
  // 項目の並びは、操作したときだけ保存する（デザインの切り替えで表示数が固定されないように）
  const save = (patch: Partial<typeof presentation>) => actions.savePresentation({ ...presentation, ...patch })

  const patchBlock = (fieldId: string, patch: Partial<PresentationBlock>) =>
    save({ blocks: [...blocks.map(b => (b.fieldId === fieldId ? { ...b, ...patch } : b)), ...dormant] })
  const move = (index: number, delta: number) => {
    const next = [...blocks]
    const [item] = next.splice(index, 1)
    next.splice(index + delta, 0, item)
    save({ blocks: [...next, ...dormant] })
  }

  const [naming, setNaming] = useState(false)
  const [templateName, setTemplateName] = useState('')
  const [saved, setSaved] = useState(false)

  return (
    <>
      <p className="vc-hint">テンプレートを変えると、聞かれる項目と公開される項目が変わります。入力した内容は消えません。</p>

      <CardStage card={card} values={values} onOrientation={o => save({ orientation: o })} />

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
            <button type="button" className="vc-chip" aria-pressed={!presentation.background} onClick={() => save({ background: undefined })}>{fixed ? '標準' : 'テーマ色'}</button>
            {CARD_BACKGROUNDS.map((src, i) => (
              <button key={src} type="button" className="vc-chip" aria-label={`背景${i + 1}`} aria-pressed={presentation.background === src}
                onClick={() => save({ background: src })}
                style={{ width: 56, backgroundImage: `url(${src})`, backgroundSize: 'cover', outline: presentation.background === src ? '3px solid #00aadb' : undefined }} />
            ))}
          </div>
        </section>

      <section className="vc-panel vc-stack">
        <div className="vc-row vc-between">
          <h2 className="vc-h2">テーマ</h2>
        </div>
        <div className="vc-chips">
          {THEMES.map(t => (
            <button key={t.id} type="button" className="vc-chip" aria-pressed={presentation.theme.id === t.id}
              onClick={() => save({ theme: { ...t } })}>
              <span aria-hidden style={{ display: 'inline-block', width: 14, height: 14, borderRadius: 7, background: t.background, border: '1px solid #999', marginRight: 6, verticalAlign: -2 }} />
              {t.label}
            </button>
          ))}
        </div>
        <div className="vc-row">
          <label className="vc-check">
            アクセント色
            <input type="color" value={presentation.theme.accent} style={{ width: 44, height: 36 }}
              onChange={e => save({ theme: { ...presentation.theme, accent: e.target.value } })} />
          </label>
          <label className="vc-check">
            書体
            <select className="vc-input" value={presentation.theme.font}
              onChange={e => save({ theme: { ...presentation.theme, font: e.target.value as Theme['font'] } })}>
              {Object.entries(FONT_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        </div>
      </section>

      <section className="vc-panel">
        <h2 className="vc-h2">{fixed ? 'カードに出す項目' : '項目の並びと表現'}</h2>
        {outside.map(o => <p key={o.label} className="vc-hint">{o.label}のカードには枠がないため出ない項目：{o.names.join('、')}</p>)}
        {outside.length > 0 && <p className="vc-hint">「おまかせ」にすると出せます。</p>}
        {blocks.length === 0 && <p className="vc-lead">「内容」で公開する項目を入力すると、ここで並べ替えられます。</p>}
        {blocks.map((block, i) => {
          const field = catalog.fields.find(f => f.id === block.fieldId)!
          return (
            <div key={block.fieldId} className="vc-field vc-stack" style={{ gap: 6 }} data-block={field.key}>
              <div className="vc-row vc-between">
                <label className="vc-check">
                  <input type="checkbox" checked={!block.hidden} onChange={e => patchBlock(block.fieldId, { hidden: !e.target.checked })} />
                  <b>{field.label}</b>
                </label>
                {!fixed && <span className="vc-row">
                  <button type="button" className="vc-btn vc-btn-sm" aria-label={`${field.label}を上へ`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                  <button type="button" className="vc-btn vc-btn-sm" aria-label={`${field.label}を下へ`} disabled={i === blocks.length - 1} onClick={() => move(i, 1)}>↓</button>
                </span>}
              </div>
              {!block.hidden && !fixed && (
                <div className="vc-row">
                  <select className="vc-input" style={{ width: 'auto' }} aria-label={`${field.label}の幅`} value={block.width}
                    onChange={e => patchBlock(block.fieldId, { width: e.target.value as 'full' | 'half' })}>
                    <option value="full">幅いっぱい</option>
                    <option value="half">半分</option>
                  </select>
                </div>
              )}
            </div>
          )
        })}
      </section>

      <div className="vc-row">
        <button type="button" className="vc-btn" onClick={() => { setSaved(false); setTemplateName(''); setNaming(true) }}>
          このデザインをテンプレートとして保存
        </button>
        {saved && <span role="status" className="vc-tag vc-tag-ok">保存しました</span>}
      </div>
      <Dialog open={naming} onClose={() => setNaming(false)} title="テンプレートとして保存">
        <p className="vc-lead">保存されるのは見た目と並びだけで、入力した内容は含まれません。</p>
        <input className="vc-input" aria-label="テンプレート名" value={templateName} maxLength={30} onChange={e => setTemplateName(e.target.value)} />
        <div className="vc-row">
          <button type="button" className="vc-btn vc-btn-primary" disabled={!templateName.trim()}
            onClick={() => {
              actions.saveTemplate({ ...presentation, blocks: [...blocks, ...dormant] }, templateName.trim())
              setNaming(false)
              setSaved(true)
            }}>
            保存
          </button>
          <button type="button" className="vc-btn vc-btn-ghost" onClick={() => setNaming(false)}>やめる</button>
        </div>
      </Dialog>
    </>
  )
}

function CardStage({ card, values, onOrientation }: {
  card: Card
  values: Record<string, CanonicalValue>
  onOrientation: (o: 'landscape' | 'portrait') => void
}) {
  const data = useBeta()
  const presentation = getPresentation(data, card.id, 'card')
  const size = cardSize(presentation.orientation)
  const cardRef = useRef<HTMLDivElement>(null)
  const [overflow, setOverflow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const download = async () => {
    if (!cardRef.current) return
    setBusy(true)
    setError(null)
    try {
      // 縦カードは内容に合わせて伸びるので、高さは実際の要素に合わせる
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
      <div className="vc-chips" role="group" aria-label="カードの向き">
        {([['landscape', '横（PC・画像向け）'], ['portrait', '縦（スマホ向け）']] as const).map(([o, label]) => (
          <button key={o} type="button" className="vc-chip" aria-pressed={presentation.orientation === o} onClick={() => onOrientation(o)}>{label}</button>
        ))}
      </div>
      <CardArtwork catalog={data.catalog} values={values} presentation={presentation} cardRef={cardRef} onOverflow={setOverflow}
        maxWidth={presentation.orientation === 'portrait' ? 360 : undefined} />
      {overflow && (
        <p role="alert" className="vc-error">
          項目がカードに入りきりません。下の一覧で表示する項目を減らすか、「縦」に切り替えてください。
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
