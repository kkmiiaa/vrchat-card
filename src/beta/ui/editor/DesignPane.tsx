'use client'

import Link from 'next/link'
import { useLayoutEffect, useRef, useState } from 'react'
import { toPng } from 'html-to-image'
import type { CanonicalValue, Medium, PresentationBlock, Profile, Theme } from '../../contracts'
import { THEMES } from '../../data/seed'
import { resolveBlocks } from '../../domain/presentation'
import { rendererFor, renderersFor } from '../../renderers'
import { getPresentation, useBeta } from '../../store/store'
import { Dialog } from '../parts'
import { CARD_SIZE, ProfileCardView } from '../ProfileView'

const FONT_LABELS: Record<Theme['font'], string> = { sans: 'ゴシック', rounded: '丸ゴシック', serif: '明朝', mono: '等幅' }

type Props = {
  profile: Profile
  values: Record<string, CanonicalValue>
  medium: Medium
  onMedium: (medium: Medium) => void
}

export default function DesignPane({ profile, values, medium, onMedium }: Props) {
  const data = useBeta()
  const { catalog, actions } = data
  const presentation = getPresentation(data, profile.id, medium)
  const blocks = resolveBlocks(presentation, catalog, Object.keys(values))
  // 非公開や未回答に戻した項目の並びも保持する
  const dormant = presentation.blocks.filter(b => values[b.fieldId] === undefined)
  const save = (patch: Partial<typeof presentation>) =>
    actions.savePresentation({ ...presentation, blocks: [...blocks, ...dormant], ...patch })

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
      <div className="vc-chips" role="group" aria-label="編集する媒体">
        <button type="button" className="vc-chip" aria-pressed={medium === 'web'} onClick={() => onMedium('web')}>Webページ</button>
        <button type="button" className="vc-chip" aria-pressed={medium === 'card'} onClick={() => onMedium('card')}>画像カード</button>
      </div>
      <p className="vc-hint">ここで変わるのは見た目だけです。入力した内容・公開設定・検索結果は変わりません。</p>

      {medium === 'card' && <CardStage profile={profile} values={values} onOrientation={o => save({ orientation: o })} />}

      <section className="vc-panel vc-stack">
        <div className="vc-row vc-between">
          <h2 className="vc-h2">テーマ</h2>
          <Link className="vc-btn vc-btn-sm" href={`/beta/templates?profile=${profile.id}`}>テンプレートから選ぶ</Link>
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
        <h2 className="vc-h2">項目の並びと表現</h2>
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
                <span className="vc-row">
                  <button type="button" className="vc-btn vc-btn-sm" aria-label={`${field.label}を上へ`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                  <button type="button" className="vc-btn vc-btn-sm" aria-label={`${field.label}を下へ`} disabled={i === blocks.length - 1} onClick={() => move(i, 1)}>↓</button>
                </span>
              </div>
              {!block.hidden && (
                <div className="vc-row">
                  <select className="vc-input" style={{ width: 'auto' }} aria-label={`${field.label}の表現`}
                    value={rendererFor(field, block.rendererKey, medium).key}
                    onChange={e => patchBlock(block.fieldId, { rendererKey: e.target.value })}>
                    {renderersFor(field, medium).map(r => <option key={r.key} value={r.key}>{r.label}</option>)}
                  </select>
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

function CardStage({ profile, values, onOrientation }: {
  profile: Profile
  values: Record<string, CanonicalValue>
  onOrientation: (o: 'landscape' | 'portrait') => void
}) {
  const data = useBeta()
  const presentation = getPresentation(data, profile.id, 'card')
  const size = CARD_SIZE[presentation.orientation]
  const stageRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.4)
  const [overflow, setOverflow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const maxWidth = presentation.orientation === 'portrait' ? 360 : Infinity

  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const fit = () => setScale(Math.min(stage.clientWidth, maxWidth) / size.width)
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [size.width, maxWidth])

  useLayoutEffect(() => {
    const measure = () => {
      const body = cardRef.current?.querySelector('.vp-card-body')
      if (body) setOverflow(body.scrollHeight > body.clientHeight + 1)
    }
    measure()
    // Web フォントの読み込みで高さが変わるため測り直す
    document.fonts.ready.then(measure)
  }, [values, presentation])

  const download = async () => {
    if (!cardRef.current) return
    setBusy(true)
    setError(null)
    try {
      const url = await toPng(cardRef.current, { ...size, pixelRatio: 2, cacheBust: true })
      const a = document.createElement('a')
      a.href = url
      a.download = `vaacard-${profile.handle}.png`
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
        {([['landscape', '横'], ['portrait', '縦']] as const).map(([o, label]) => (
          <button key={o} type="button" className="vc-chip" aria-pressed={presentation.orientation === o} onClick={() => onOrientation(o)}>{label}</button>
        ))}
      </div>
      <div ref={stageRef}>
        <div className="vc-card-stage" style={{ width: size.width * scale, height: size.height * scale, margin: '0 auto' }}>
          <div style={{ transform: `scale(${scale})`, width: size.width }}>
            <ProfileCardView ref={cardRef} catalog={data.catalog} values={values} presentation={presentation}
              handle={profile.handle} communityIds={profile.communities.filter(c => c.visibility === 'public').map(c => c.communityId)}
              footer={`vaacard / ${profile.handle}`} />
          </div>
        </div>
      </div>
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
