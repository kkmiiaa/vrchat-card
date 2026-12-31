/** プロフィールの見出し。現行の `/u/[slug]` の作り（アイコン・名前・自己紹介・リンクを中央に）に合わせる。
 * onAvatar があれば（本人の画面）、アイコンを押して画像を選べる。 */
import { HiOutlineCamera, HiOutlineLink } from 'react-icons/hi'
import type { Profile } from '../contracts'
import { describeLink } from '../domain/links'

function Avatar({ profile }: { profile: Profile }) {
  return profile.avatarUrl
    // eslint-disable-next-line @next/next/no-img-element
    ? <img className="vc-profile-avatar" src={profile.avatarUrl} alt="" />
    : <span className="vc-profile-avatar" aria-hidden>{[...profile.displayName.trim()][0] ?? '?'}</span>
}

export default function ProfileHeader({ profile, action, onAvatar }: { profile: Profile; action?: React.ReactNode; onAvatar?: (file: File) => void }) {
  const links = profile.links.flatMap(url => {
    const link = describeLink(url)
    return link ? [{ url: url.trim(), ...link }] : []
  })
  return (
    <header className="vc-profile fade-up" data-action={!!action}>
      {action && <div className="vc-profile-action">{action}</div>}
      {onAvatar ? (
        <label className="vc-profile-pick" title="画像を変える">
          <Avatar profile={profile} />
          <span className="vc-profile-camera" aria-hidden><HiOutlineCamera /></span>
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" aria-label="アイコン画像を選ぶ"
            onChange={e => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) onAvatar(file)
            }} />
        </label>
      ) : <Avatar profile={profile} />}
      <h1 className="vc-h1">{profile.displayName}</h1>
      <p className="vc-profile-slug">@{profile.slug}</p>
      {profile.bio && <p className="vc-profile-bio">{profile.bio}</p>}
      {links.length > 0 && (
        <div className="vc-profile-links">
          {links.map((link, i) => (
            <a key={i} href={link.url} target="_blank" rel="noopener noreferrer nofollow" style={{ borderColor: link.color, color: link.color }}>
              <span aria-hidden>{link.icon ?? <HiOutlineLink />}</span>{link.label}
            </a>
          ))}
        </div>
      )}
    </header>
  )
}
