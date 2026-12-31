/** プロフィールの見出し。現行の `/u/[slug]` の作り（アイコン・名前・自己紹介・リンクを中央に）に合わせる。 */
import { HiOutlineLink } from 'react-icons/hi'
import type { Profile } from '../contracts'

export default function ProfileHeader({ profile, action }: { profile: Profile; action?: React.ReactNode }) {
  const links = profile.links.filter(url => /^https?:\/\//i.test(url))
  return (
    <header className="vc-profile fade-up" data-action={!!action}>
      {action && <div className="vc-profile-action">{action}</div>}
      <span className="vc-profile-avatar" aria-hidden>{[...profile.displayName.trim()][0] ?? '?'}</span>
      <h1 className="vc-h1">{profile.displayName}</h1>
      <p className="vc-profile-slug">@{profile.slug}</p>
      {profile.bio && <p className="vc-profile-bio">{profile.bio}</p>}
      {links.length > 0 && (
        <div className="vc-profile-links">
          {links.map(url => (
            <a key={url} href={url} target="_blank" rel="noopener noreferrer nofollow"><HiOutlineLink aria-hidden />{url.replace(/^https?:\/\//i, '')}</a>
          ))}
        </div>
      )}
    </header>
  )
}
