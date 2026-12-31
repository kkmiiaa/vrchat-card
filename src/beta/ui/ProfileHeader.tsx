/** プロフィールの枠。本人と他の人で同じ見た目にし、本人の操作だけを action で右上に足す。 */
import type { Profile } from '../contracts'

export default function ProfileHeader({ profile, action }: { profile: Profile; action?: React.ReactNode }) {
  const links = profile.links.filter(url => /^https?:\/\//i.test(url))
  return (
    <header className="vc-panel vc-stack" style={{ alignItems: 'center', textAlign: 'center', gap: 6 }}>
      {action && <div style={{ alignSelf: 'flex-end' }}>{action}</div>}
      <h1 className="vc-h1">{profile.displayName}</h1>
      <p className="vc-hint">@{profile.slug}</p>
      {profile.bio && <p className="vc-lead" style={{ whiteSpace: 'pre-wrap' }}>{profile.bio}</p>}
      {links.map(url => (
        <a key={url} href={url} target="_blank" rel="noopener noreferrer nofollow" className="vc-btn vc-btn-sm">{url.replace(/^https?:\/\//i, '')}</a>
      ))}
    </header>
  )
}
