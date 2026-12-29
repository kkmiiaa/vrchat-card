'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import type { Community, PublicProfile } from '../contracts'
import { toPublicProfile } from '../domain/search'
import { useBeta, getPresentation } from '../store/store'
import CardArtwork from '../card/CardArtwork'

export function CommunityTile({ community, count }: { community: Community; count: number }) {
  return (
    <Link href={`/beta/communities/${community.slug}`} className="vc-panel vc-com" style={{ '--com': community.color } as React.CSSProperties}>
      <span className="vc-com-emoji" aria-hidden>{community.emoji}</span>
      <h3 className="vc-h2">{community.label}</h3>
      <p className="vc-lead">{community.tagline}</p>
      <span className="vc-tag">公開プロフィール {count}件</span>
    </Link>
  )
}

export function ProfileResultCard({ profile }: { profile: PublicProfile }) {
  const data = useBeta()
  const { catalog } = data
  const byRole = (role: string) => {
    const f = catalog.fields.find(x => x.role === role && profile.values[x.id] !== undefined)
    return f ? String(profile.values[f.id]) : null
  }
  const title = byRole('title') ?? profile.handle
  return (
    <Link href={`/beta/p/${profile.handle}?view=profile`} className="vc-panel vc-stack" style={{ gap: 8, alignContent: 'start' }}>
      <span aria-hidden style={{ display: 'block', pointerEvents: 'none' }}>
        <CardArtwork catalog={catalog} values={profile.values} presentation={getPresentation(data, profile.id, 'card')} maxWidth={420} />
      </span>
      <span style={{ minWidth: 0 }}>
        <b>{title}</b>
        <span className="vc-lead" style={{ display: 'block' }}>{byRole('summary')}</span>
        <span className="vc-chips" style={{ gap: 4 }}>
          {catalog.communities.filter(c => profile.communityIds.includes(c.id)).map(c => (
            <span key={c.id} className="vc-tag">{c.emoji} {c.label}</span>
          ))}
        </span>
      </span>
    </Link>
  )
}

/** テーマを自分で切り替えていくトップの見本 */
export function FaceDeck() {
  const data = useBeta()
  const [index, setIndex] = useState(0)
  const faces = data.profiles.filter(p => p.status === 'published' && data.presentations.some(x => x.profileId === p.id))

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => setIndex(i => i + 1), 3200)
    return () => clearInterval(timer)
  }, [])

  if (!faces.length) return null
  const profile = faces[index % faces.length]
  // 公開ページと同じ投影を通し、非公開の値や所属を出さない
  const shown = toPublicProfile(profile)!
  return (
    <div aria-hidden style={{ width: '100%', maxWidth: 560, margin: '0 auto', pointerEvents: 'none' }}>
      <CardArtwork catalog={data.catalog} values={shown.values} presentation={getPresentation(data, profile.id, 'card')} />
    </div>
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
