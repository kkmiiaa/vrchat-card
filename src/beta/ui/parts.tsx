'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import type { Community, PublicCard } from '../contracts'
import { useBeta, getPresentation } from '../store/store'
import { CARD_BG_FALLBACK, getBackgroundStyle } from '@/utils/backgroundUtils'
import { cardBackground, FONTS } from '../card/CardArtwork'
import { buildWebView } from '../card/cardWebView'

export function CommunityTile({ community, count }: { community: Community; count: number }) {
  return (
    <Link href={`/beta/communities/${community.slug}`} className="vc-panel vc-com" style={{ '--com': community.color } as React.CSSProperties}>
      <span className="vc-com-emoji" aria-hidden>{community.emoji}</span>
      <h3 className="vc-h2">{community.label}</h3>
      <p className="vc-lead">{community.tagline}</p>
      <span className="vc-tag">公開カード {count}件</span>
    </Link>
  )
}

/**
 * 一覧の1人分。カードの画像を縮めると文字が読めないので、
 * カードの背景と白い下地を使い、要点だけを読める大きさで並べる。
 */
export function ResultCard({ card }: { card: PublicCard }) {
  const data = useBeta()
  const { catalog } = data
  const presentation = getPresentation(data, card.id, 'card')
  const { identity: { avatar, title, summary }, chapters } = buildWebView(catalog, card.values, card.communityId, presentation.designId)
  const name = title ? String(card.values[title.id]) : card.handle
  // いくつも選べる項目（好きなもの・言語など）は、その人の手がかりになる
  const tags = [...new Set(chapters.flatMap(c => c.rows).flatMap(row =>
    row.kind === 'field' && Array.isArray(row.value)
      ? row.value.map(v => row.field.options?.find(o => o.id === v)?.label ?? String(v))
      : [],
  ))].slice(0, 4)
  const bg = cardBackground(presentation)
  return (
    <Link href={`/beta/p/${card.handle}?view=web`} className="vc-person" style={{ fontFamily: FONTS[presentation.theme.font] }}>
      <span className="vc-person-bg" aria-hidden style={{ background: getBackgroundStyle(bg.type, bg.value as string | [string, string], null, CARD_BG_FALLBACK) ?? CARD_BG_FALLBACK }} />
      <span className="vc-person-body">
        {avatar
          // eslint-disable-next-line @next/next/no-img-element
          ? <img className="vc-person-photo" src={String(card.values[avatar.id])} alt="" />
          : <span className="vc-person-photo" aria-hidden>{[...name][0]}</span>}
        <b className="vc-person-name">{name}</b>
        {catalog.communities.filter(c => c.id === card.communityId).map(c => (
          <span key={c.id} className="vc-tag">{c.emoji} {c.label}</span>
        ))}
        {summary && <span className="vc-person-summary">{String(card.values[summary.id])}</span>}
        {tags.length > 0 && (
          <span className="vc-person-tags">{tags.map(t => <span key={t}>{t}</span>)}</span>
        )}
      </span>
    </Link>
  )
}


export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])
  return (
    <dialog ref={ref} className="vc-dialog" onClose={onClose} aria-label={title}>
      {open && (
        <div className="vc-stack">
          <h2 className="vc-h2">{title}</h2>
          {children}
        </div>
      )}
    </dialog>
  )
}
