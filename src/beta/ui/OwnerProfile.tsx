'use client'

/** 本人が自分のページを開いたときの画面。その場でプロフィールを直し、全カードを管理する。 */
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { MOCK_ACCOUNT_ID } from '../data/seed'
import { scopeOf } from '../domain/scope'
import { publicCard, useBeta } from '../store/store'
import CardPreview from './CardPreview'
import { Dialog } from './parts'
import ProfileHeader from './ProfileHeader'
import ShareDialog from './ShareDialog'

export default function OwnerProfile() {
  const data = useBeta()
  const { catalog, profiles, cards, actions } = data
  const me = profiles.find(p => p.accountId === MOCK_ACCOUNT_ID)!
  const router = useRouter()
  const mine = cards.filter(p => p.accountId === MOCK_ACCOUNT_ID)
  const [deleting, setDeleting] = useState<string | null>(null)
  const target = mine.find(p => p.id === deleting)
  const [editing, setEditing] = useState(false)
  const [menu, setMenu] = useState<string | null>(null)
  const [sharing, setSharing] = useState<string | null>(null)
  const nameField = catalog.fields.find(f => f.role === 'title')

  return (
    <div className="vc-stack">
      {editing ? (
        <section className="vc-panel vc-stack" aria-label="プロフィールを編集">
          <h1 className="vc-h2">プロフィールを編集</h1>
          <label className="vc-label" htmlFor="me-name">表示名</label>
          <input id="me-name" className="vc-input" value={me.displayName} maxLength={30} onChange={e => actions.updateProfile({ displayName: e.target.value })} />
          <label className="vc-label" htmlFor="me-bio">自己紹介</label>
          <textarea id="me-bio" className="vc-input" rows={2} value={me.bio} maxLength={200} onChange={e => actions.updateProfile({ bio: e.target.value })} />
          <label className="vc-label" htmlFor="me-links">リンク（1行に1つ）</label>
          <textarea id="me-links" className="vc-input" rows={2} value={me.links.join('\n')} onChange={e => actions.updateProfile({ links: e.target.value.split('\n') })} />
          <div><button type="button" className="vc-btn vc-btn-primary vc-btn-sm" onClick={() => setEditing(false)}>完了</button></div>
        </section>
      ) : (
        <ProfileHeader profile={me} action={
          <button type="button" className="vc-btn vc-btn-sm" onClick={() => setEditing(true)}>✎ プロフィールを編集</button>
        } />
      )}

      <div className="vc-row vc-between">
        <h2 className="vc-h2">カード</h2>
        <Link href="/beta/create" className="vc-btn vc-btn-primary">新しいカードを作る</Link>
      </div>
      {mine.length === 0 && <p className="vc-panel">まだカードがありません。</p>}
      <div className="vc-grid">
        {mine.map(card => {
          const entry = nameField && card.values[nameField.id]
          const name = entry?.answer.state === 'answered' ? String(entry.answer.value) : '名前未設定'
          const scope = scopeOf(card)
          // 持ち主には非公開でも見せるので、公開済みとして値を組み立てる
          const shown = publicCard(data, { ...card, status: 'published' })!
          return (
            <article key={card.id} className="vc-panel vc-stack" style={{ gap: 10 }} aria-label={card.internalName}>
              <Link href={`/beta/edit/${card.id}`} aria-label={`${card.internalName}の画像から編集`}>
                <span aria-hidden style={{ display: 'block', pointerEvents: 'none' }}>
                  <CardPreview card={card} values={shown.values} />
                </span>
              </Link>
              <div className="vc-row vc-between">
                <h3 className="vc-h2">{card.internalName}</h3>
                <span className={scope.id === 'private' ? 'vc-tag' : 'vc-tag vc-tag-ok'}>{scope.label}</span>
              </div>
              <div>
                <b>{name}</b>
                <div className="vc-chips" style={{ gap: 4 }}>
                  {catalog.communities.filter(c => c.id === card.communityId).map(c => (
                    <span key={c.id} className="vc-tag">{c.emoji} {c.label}</span>
                  ))}
                </div>
              </div>
              <div className="vc-row">
                <Link href={`/beta/edit/${card.id}`} className="vc-btn vc-btn-primary vc-btn-sm">編集</Link>
                <button type="button" className="vc-btn vc-btn-sm" onClick={() => setSharing(card.id)}>公開の範囲・共有</button>
                <button type="button" className="vc-btn vc-btn-ghost vc-btn-sm" aria-label="その他の操作" onClick={() => setMenu(card.id)}>⋯</button>
              </div>
              <ShareDialog card={card} open={sharing === card.id} onClose={() => setSharing(null)} />
              <Dialog open={menu === card.id} onClose={() => setMenu(null)} title={`「${card.internalName}」の操作`}>
                <Link href={`/beta/p/${card.handle}`} className="vc-btn">カードを表示</Link>
                <button type="button" className="vc-btn"
                  onClick={() => router.push(`/beta/edit/${actions.duplicateCard(card.id)}`)}>複製</button>
                <button type="button" className="vc-btn vc-btn-danger" onClick={() => { setMenu(null); setDeleting(card.id) }}>削除</button>
                <button type="button" className="vc-btn vc-btn-ghost" onClick={() => setMenu(null)}>閉じる</button>
              </Dialog>
            </article>
          )
        })}
      </div>

      <section className="vc-panel vc-stack">
        <h2 className="vc-h2">試作データ</h2>
        <p className="vc-hint">このブラウザに保存した試作データを初期状態に戻します。</p>
        <div><button type="button" className="vc-btn vc-btn-sm" onClick={() => setDeleting('reset')}>初期状態に戻す</button></div>
      </section>

      <Dialog open={!!deleting} onClose={() => setDeleting(null)} title={deleting === 'reset' ? '試作データを戻しますか？' : 'カードを削除しますか？'}>
        <p className="vc-lead">
          {deleting === 'reset' ? '作成・変更した内容がすべて消えます。' : `「${target?.internalName}」の内容とデザインが消えます。元に戻せません。`}
        </p>
        <div className="vc-row">
          <button type="button" className="vc-btn vc-btn-danger"
            onClick={() => {
              if (deleting === 'reset') actions.reset()
              else if (deleting) actions.deleteCard(deleting)
              setDeleting(null)
            }}>
            {deleting === 'reset' ? '戻す' : '削除する'}
          </button>
          <button type="button" className="vc-btn" onClick={() => setDeleting(null)}>やめる</button>
        </div>
      </Dialog>
    </div>
  )
}
