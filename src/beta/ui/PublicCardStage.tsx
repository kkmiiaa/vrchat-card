'use client'

/**
 * 公開ページ。背景を画面全体に広げ、その上に「カード」か「プロフィール」を出す。
 * カードは見栄えと画像保存用、プロフィールは全項目を読む用。
 */
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useCardMotion } from '@/hooks/useCardMotion'
import { CARD_BG_FALLBACK, getBackgroundStyle } from '@/utils/backgroundUtils'
import type { PublicCard } from '../contracts'
import CardArtwork, { cardBackground, CARD_SIZE } from '../card/CardArtwork'
import { getPresentation, useBeta } from '../store/store'
import CardWebView, { Contact } from './CardWebView'
import { buildWebView } from '../card/cardWebView'

export type PublicView = 'card' | 'web'

/** 横長カードは画面の高さに収まる範囲でできるだけ大きく出す */
const { width: W, height: H } = CARD_SIZE
const LANDSCAPE_MAX = `min(1200px, max(520px, calc((100dvh - 364px) * ${W / H})))`

const VIEWS: [PublicView, string][] = [['card', 'カード表示'], ['web', 'Web表示']]

function useCopiedToast() {
  const [toast, setToast] = useState<string | null>(null)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const onCopied = (e: Event) => {
      setToast((e as CustomEvent<string>).detail)
      clearTimeout(timer)
      timer = setTimeout(() => setToast(null), 1800)
    }
    window.addEventListener('vaacard:copied', onCopied)
    return () => { window.removeEventListener('vaacard:copied', onCopied); clearTimeout(timer) }
  }, [])
  return toast
}

type Props = {
  card: PublicCard
  /** カード / プロフィールの下に置く操作 */
  children: (view: PublicView) => React.ReactNode
}

export default function PublicCardStage({ card, children }: Props) {
  const data = useBeta()
  const view: PublicView = useSearchParams().get('view') === 'web' ? 'web' : 'card'
  const presentation = getPresentation(data, card.id, 'card')
  const bg = cardBackground(presentation)
  const motion = useCardMotion(true)
  const toast = useCopiedToast()
  const { contacts } = buildWebView(data.catalog, card.values, card.communityId, presentation.designId)

  // 表示の切り替えは URL に残し、そのまま送れるようにする
  const show = (next: PublicView) =>
    window.history.replaceState(null, '', next === 'card' ? window.location.pathname : '?view=web')

  return (
    <div className="vc-stage">
      {/* 背景は画面に固定する。内容の高さで拡大率や色の出方が変わらないように */}
      <div className="vc-stage-bg" aria-hidden style={{ background: getBackgroundStyle(bg.type, bg.value as string | [string, string], null, CARD_BG_FALLBACK) ?? CARD_BG_FALLBACK }} />
      <style>{`
        .vaacard-sns-item { transition: transform 0.15s ease, box-shadow 0.15s ease; }
        .vaacard-sns-item:hover { transform: scale(1.04); box-shadow: 0 2px 12px rgba(0,170,219,0.22); }
      `}</style>
      <header className="vc-stage-top"><Link href="/beta">vaacard</Link></header>
      <div className="vc-stage-body">
        <div className="vc-stage-switch" role="group" aria-label="表示の切り替え">
          {VIEWS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => show(id)}>{label}</button>
          ))}
        </div>
        <div className="vc-stage-toast" role="status" data-show={!!toast}>{toast}</div>
        {view === 'card' ? (
          <div style={{ width: '100%', maxWidth: LANDSCAPE_MAX, margin: '0 auto' }}>
            <div {...motion.props} className={motion.className} style={motion.style}>
              <CardArtwork catalog={data.catalog} values={card.values} presentation={presentation} interactive />
            </div>
          </div>
        ) : null}
        {/* Web 表示は上部に連絡先があるので、カード表示の下にだけ出す */}
        {view === 'card' && contacts.length > 0 && (
          <div className="vc-stage-sns">
            {contacts.map(f => <Contact key={f.id} field={f} value={card.values[f.id]} />)}
          </div>
        )}
        {view === 'web' && (
          <CardWebView catalog={data.catalog} card={card} presentation={presentation} />
        )}
        {children(view)}
      </div>
    </div>
  )
}
