'use client'

/** 公開ページ: 現行の共有ページと同じく、カードの背景を画面全体に広げ、カードを動かせる。 */
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useCardMotion } from '@/hooks/useCardMotion'
import { CARD_BG_FALLBACK, getBackgroundStyle } from '@/utils/backgroundUtils'
import type { CanonicalValue, Presentation, Profile } from '../contracts'
import CardArtwork, { cardBackground, useFittingOrientation } from '../card/CardArtwork'
import { getPresentation, useBeta } from '../store/store'

const ORIENTATIONS: [Presentation['orientation'], string][] = [['landscape', 'カード'], ['portrait', 'Web']]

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
  profile: Profile
  values: Record<string, CanonicalValue>
  /** カードの下に置く操作 */
  children: React.ReactNode
}

export default function PublicCardStage({ profile, values, children }: Props) {
  const data = useBeta()
  const ref = useRef<HTMLDivElement>(null)
  const fitting = useFittingOrientation(ref)
  const [chosen, setChosen] = useState<Presentation['orientation'] | null>(null)
  const orientation = chosen ?? fitting
  const presentation = { ...getPresentation(data, profile.id, 'card'), orientation }
  const bg = cardBackground(presentation)
  const motion = useCardMotion(true)
  const toast = useCopiedToast()

  return (
    <div className="vc-stage" style={{ background: getBackgroundStyle(bg.type, bg.value as string | [string, string], null, CARD_BG_FALLBACK) ?? CARD_BG_FALLBACK }}>
      <style>{`
        .vaacard-sns-item { transition: transform 0.15s ease, box-shadow 0.15s ease; }
        .vaacard-sns-item:hover { transform: scale(1.04); box-shadow: 0 2px 12px rgba(0,170,219,0.22); }
      `}</style>
      <header className="vc-stage-top"><Link href="/beta">vaacard</Link></header>
      <div ref={ref} className="vc-stage-body">
        <div style={{ width: '100%', maxWidth: orientation === 'portrait' ? 480 : 900, margin: '0 auto' }}>
          <div {...motion.props} className={motion.className} style={motion.style}>
            <div className="vc-stage-toast" role="status" data-show={!!toast}>{toast}</div>
            <CardArtwork catalog={data.catalog} values={values} presentation={presentation} interactive />
          </div>
        </div>
        <div className="vc-stage-switch" role="group" aria-label="カードの向き">
          {ORIENTATIONS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={orientation === id} onClick={() => setChosen(id)}>{label}</button>
          ))}
        </div>
        {children}
      </div>
    </div>
  )
}
