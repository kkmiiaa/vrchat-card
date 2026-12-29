'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { MOCK_ACCOUNT_ID } from '@/beta/data/seed'
import { useBeta } from '@/beta/store/store'
import { Dialog } from '@/beta/ui/parts'
import ShareButtons from '@/beta/ui/ShareButtons'

export default function MyPage() {
  const { catalog, profiles, actions } = useBeta()
  const router = useRouter()
  const mine = profiles.filter(p => p.accountId === MOCK_ACCOUNT_ID)
  const [deleting, setDeleting] = useState<string | null>(null)
  const target = mine.find(p => p.id === deleting)
  const nameField = catalog.fields.find(f => f.role === 'title')

  return (
    <div className="vc-stack">
      <div className="vc-row vc-between">
        <h1 className="vc-h1">マイプロフィール</h1>
        <Link href="/beta/create" className="vc-btn vc-btn-primary">新しく作る</Link>
      </div>
      <p className="vc-lead">活動名義や目的ごとに分けられます。プロフィール同士は他の人からは結び付きません。</p>

      {mine.length === 0 && <p className="vc-panel">まだプロフィールがありません。</p>}
      <div className="vc-grid">
        {mine.map(profile => {
          const entry = nameField && profile.values[nameField.id]
          const name = entry?.answer.state === 'answered' ? String(entry.answer.value) : '名前未設定'
          const published = profile.status === 'published'
          return (
            <article key={profile.id} className="vc-panel vc-stack" style={{ gap: 10 }} aria-label={profile.internalName}>
              <div className="vc-row vc-between">
                <h2 className="vc-h2">{profile.internalName}</h2>
                <span className={published ? 'vc-tag vc-tag-ok' : 'vc-tag'}>{published ? '公開中' : '下書き'}</span>
              </div>
              <div>
                <b>{name}</b>
                <div className="vc-hint">/beta/p/{profile.handle}</div>
                <div className="vc-chips" style={{ gap: 4 }}>
                  {catalog.communities.filter(c => profile.communities.some(x => x.communityId === c.id)).map(c => (
                    <span key={c.id} className="vc-tag">{c.emoji} {c.label}</span>
                  ))}
                </div>
              </div>
              <div className="vc-row">
                <Link href={`/beta/edit/${profile.id}`} className="vc-btn vc-btn-primary vc-btn-sm">編集</Link>
                <Link href={`/beta/p/${profile.handle}`} className="vc-btn vc-btn-sm">表示</Link>
                <Link href={`/beta/edit/${profile.id}?tab=publish`} className="vc-btn vc-btn-sm">公開設定</Link>
              </div>
              {published && <div className="vc-row"><ShareButtons handle={profile.handle} /></div>}
              <div className="vc-row">
                <button type="button" className="vc-btn vc-btn-ghost vc-btn-sm"
                  onClick={() => router.push(`/beta/edit/${actions.duplicateProfile(profile.id)}`)}>複製</button>
                <button type="button" className="vc-btn vc-btn-ghost vc-btn-sm vc-btn-danger" onClick={() => setDeleting(profile.id)}>削除</button>
              </div>
            </article>
          )
        })}
      </div>

      <section className="vc-panel vc-stack">
        <h2 className="vc-h2">試作データ</h2>
        <p className="vc-hint">このブラウザに保存した試作データを初期状態に戻します。</p>
        <div><button type="button" className="vc-btn vc-btn-sm" onClick={() => setDeleting('reset')}>初期状態に戻す</button></div>
      </section>

      <Dialog open={!!deleting} onClose={() => setDeleting(null)} title={deleting === 'reset' ? '試作データを戻しますか？' : 'プロフィールを削除しますか？'}>
        <p className="vc-lead">
          {deleting === 'reset' ? '作成・変更した内容がすべて消えます。' : `「${target?.internalName}」の内容とデザインが消えます。元に戻せません。`}
        </p>
        <div className="vc-row">
          <button type="button" className="vc-btn vc-btn-danger"
            onClick={() => {
              if (deleting === 'reset') actions.reset()
              else if (deleting) actions.deleteProfile(deleting)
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
