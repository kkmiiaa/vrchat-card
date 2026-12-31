'use client'

/** 本人が自分のページを開いたときの画面。その場でプロフィールを直し、全カードを管理する。 */
import Link from 'next/link'
import { useState } from 'react'
import { HiDotsHorizontal, HiOutlinePencil, HiOutlinePlus, HiOutlineShare } from 'react-icons/hi'
import { MOCK_ACCOUNT_ID } from '../data/seed'
import { scopeOf } from '../domain/scope'
import { shrinkToDataUrl } from '../inputs/resizeToDataUrl'
import { publicCard, useBeta } from '../store/store'
import CardTile from './CardTile'
import LinkFields from './LinkFields'
import { Dialog } from './parts'
import ProfileHeader, { Avatar } from './ProfileHeader'
import ShareButtons from './ShareButtons'
import ShareDialog from './ShareDialog'
import SlugField from './SlugField'

export default function OwnerProfile() {
  const data = useBeta()
  const { catalog, profiles, cards, actions } = data
  const me = profiles.find(p => p.accountId === MOCK_ACCOUNT_ID)!
  const mine = cards.filter(p => p.accountId === MOCK_ACCOUNT_ID)
  const [deleting, setDeleting] = useState<string | null>(null)
  const target = mine.find(p => p.id === deleting)
  const [editing, setEditing] = useState(false)
  const [imageError, setImageError] = useState<string | null>(null)
  const setAvatar = async (file: File) => {
    setImageError(null)
    try {
      actions.updateProfile({ avatarUrl: await shrinkToDataUrl(file, 320) })
    } catch {
      setImageError('画像を読み込めませんでした。別の画像を選んでください。')
    }
  }
  const [menu, setMenu] = useState<string | null>(null)
  const [sharing, setSharing] = useState<string | null>(null)

  return (
    <div className="vc-stack">
      {editing ? (
        <section className="vc-panel vc-stack" aria-label="プロフィールを編集">
          <h1 className="vc-h2">プロフィールを編集</h1>
          <span className="vc-label">アイコン画像</span>
          <div className="vc-row">
            <Avatar profile={me} />
            <label className="vc-btn vc-btn-sm vc-file">
              画像を選ぶ
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" aria-label="アイコン画像を選ぶ"
                onChange={e => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file) setAvatar(file)
                }} />
            </label>
            {me.avatarUrl && <button type="button" className="vc-btn vc-btn-ghost vc-btn-sm" onClick={() => actions.updateProfile({ avatarUrl: undefined })}>外す</button>}
          </div>
          {imageError && <p role="alert" className="vc-error">{imageError}</p>}
          <label className="vc-label" htmlFor="me-name">表示名</label>
          <input id="me-name" className="vc-input" value={me.displayName} maxLength={30} onChange={e => actions.updateProfile({ displayName: e.target.value })} />
          <label className="vc-label" htmlFor="me-bio">自己紹介</label>
          <textarea id="me-bio" className="vc-input" rows={2} value={me.bio} maxLength={200} onChange={e => actions.updateProfile({ bio: e.target.value })} />
          <SlugField />
          <LinkFields links={me.links} onChange={links => actions.updateProfile({ links })} />
          <div><button type="button" className="vc-btn vc-btn-primary vc-btn-sm" onClick={() => setEditing(false)}>完了</button></div>
        </section>
      ) : (
        <>
          <ProfileHeader profile={me} action={
            <button type="button" className="vc-btn vc-btn-sm" onClick={() => setEditing(true)}><HiOutlinePencil aria-hidden />プロフィールを編集</button>
          } />
          <div className="vc-row" style={{ justifyContent: 'center' }}>
            <ShareButtons path={`/beta/u/${me.slug}`} name={me.slug} subtle />
          </div>
        </>
      )}

      <div className="vc-row vc-between">
        <h2 className="vc-h2">カード</h2>
        <Link href="/beta/create" className="vc-btn vc-btn-primary vc-btn-sm"><HiOutlinePlus aria-hidden />新しいカードを作る</Link>
      </div>
      {mine.length === 0 && <p className="vc-panel">まだカードがありません。</p>}
      <div className="vc-tiles">
        {mine.map((card, i) => {
          const scope = scopeOf(card)
          // 持ち主には非公開でも見せるので、公開済みとして値を組み立てる
          const shown = publicCard(data, { ...card, status: 'published' })!
          return (
            <article key={card.id} className="vc-tile" aria-label={card.internalName}>
              <CardTile card={card} values={shown.values} index={i} href={`/beta/edit/${card.id}`} label={`${card.internalName}の画像から編集`}>
                <div className="vc-tile-name">
                  <h3>{card.internalName}</h3>
                  <span className={scope.id === 'private' ? 'vc-tag' : 'vc-tag vc-tag-ok'}>{scope.label}</span>
                  {catalog.communities.filter(c => c.id === card.communityId).map(c => (
                    <span key={c.id} className="vc-tag">{c.emoji} {c.label}</span>
                  ))}
                </div>
                <div className="vc-tile-actions">
                  <button type="button" className="vc-iconbtn" aria-label="公開の範囲・共有" title="公開の範囲・共有" onClick={() => setSharing(card.id)}><HiOutlineShare aria-hidden /></button>
                  <Link href={`/beta/edit/${card.id}`} className="vc-iconbtn" aria-label="編集" title="編集"><HiOutlinePencil aria-hidden /></Link>
                  <button type="button" className="vc-iconbtn" aria-label="その他の操作" title="その他の操作" onClick={() => setMenu(card.id)}><HiDotsHorizontal aria-hidden /></button>
                </div>
              </CardTile>
              <ShareDialog card={card} open={sharing === card.id} onClose={() => setSharing(null)} />
              <Dialog open={menu === card.id} onClose={() => setMenu(null)} title={`「${card.internalName}」の操作`}>
                <Link href={`/beta/p/${card.handle}`} className="vc-btn">カードを表示</Link>
                <button type="button" className="vc-btn vc-btn-danger" onClick={() => { setMenu(null); setDeleting(card.id) }}>削除</button>
                <button type="button" className="vc-btn vc-btn-ghost" onClick={() => setMenu(null)}>閉じる</button>
              </Dialog>
            </article>
          )
        })}
      </div>

      <Dialog open={!!deleting} onClose={() => setDeleting(null)} title="カードを削除しますか？">
        <p className="vc-lead">
          「{target?.internalName}」の内容とデザインが消えます。元に戻せません。
        </p>
        <div className="vc-row">
          <button type="button" className="vc-btn vc-btn-danger"
            onClick={() => {
              if (deleting) actions.deleteCard(deleting)
              setDeleting(null)
            }}>
            削除する
          </button>
          <button type="button" className="vc-btn" onClick={() => setDeleting(null)}>やめる</button>
        </div>
      </Dialog>
    </div>
  )
}
