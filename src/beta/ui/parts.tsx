'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import type { Community, PublicProfile } from '../contracts'
import { toPublicProfile } from '../domain/search'
import { useBeta, getPresentation } from '../store/store'
import { ProfileWebView } from './ProfileView'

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
  const avatar = byRole('avatar')
  const theme = getPresentation(data, profile.id, 'web').theme
  return (
    <Link href={`/beta/p/${profile.handle}`} className="vc-panel vc-row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
      <span className="vc-thumb" style={{ background: theme.background, color: theme.text, display: 'grid', placeItems: 'center', fontWeight: 900, flexShrink: 0, overflow: 'hidden' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {avatar ? <img className="vc-thumb" src={avatar} alt="" /> : [...title][0]}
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
  const faces = data.presentations.filter(p => data.profiles.some(x => x.id === p.profileId && x.status === 'published'))

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => setIndex(i => i + 1), 3200)
    return () => clearInterval(timer)
  }, [])

  if (!faces.length) return null
  const presentation = faces[index % faces.length]
  const profile = data.profiles.find(p => p.id === presentation.profileId)!
  // 公開ページと同じ投影を通し、非公開の値や所属を出さない
  const shown = toPublicProfile(profile)!
  return (
    <div className="vc-deck" aria-hidden>
      <div className="vc-deck-face">
        <ProfileWebView catalog={data.catalog} values={shown.values} presentation={presentation} handle={profile.handle}
          communityIds={shown.communityIds} />
      </div>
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
