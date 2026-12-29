'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { use, useState } from 'react'
import type { Medium } from '@/beta/contracts'
import { MOCK_ACCOUNT_ID } from '@/beta/data/seed'
import { toPublicProfile } from '@/beta/domain/search'
import { getPresentation, useBeta } from '@/beta/store/store'
import ContentPane from '@/beta/ui/editor/ContentPane'
import DesignPane from '@/beta/ui/editor/DesignPane'
import PublishPane from '@/beta/ui/editor/PublishPane'
import { ProfileWebView } from '@/beta/ui/ProfileView'

const MODES = [
  { key: 'content', label: '内容', note: '何を伝えるか' },
  { key: 'design', label: '見せ方', note: '色や並び' },
  { key: 'publish', label: '公開', note: '誰に見せるか' },
] as const

export default function EditPage({ params }: { params: Promise<{ profileId: string }> }) {
  const { profileId } = use(params)
  const data = useBeta()
  const router = useRouter()
  const search = useSearchParams()
  const tab = MODES.find(m => m.key === search.get('tab'))?.key ?? 'content'
  const [medium, setMedium] = useState<Medium>('web')
  const [preview, setPreview] = useState(false)
  const profile = data.profiles.find(p => p.id === profileId && p.accountId === MOCK_ACCOUNT_ID)

  if (!profile) {
    return (
      <div className="vc-stack">
        <p>このプロフィールは編集できません。</p>
        <div><Link href="/beta/me" className="vc-btn">マイページへ</Link></div>
      </div>
    )
  }

  // プレビューは「公開したら他の人に見える内容」と同じにする
  const shown = toPublicProfile({ ...profile, status: 'published' })!
  const cardMode = tab === 'design' && medium === 'card'
  const goto = (key: string) => {
    setPreview(false)
    router.replace(`/beta/edit/${profile.id}?tab=${key}`, { scroll: false })
  }

  return (
    <div className="vc-stack">
      <div className="vc-row vc-between">
        <h1 className="vc-h2">
          <input className="vc-input" aria-label="プロフィールの管理名（自分だけに表示）" value={profile.internalName} maxLength={30}
            onChange={e => data.actions.updateProfile(profile.id, { internalName: e.target.value })} />
        </h1>
        <span className="vc-row">
          <span className={profile.status === 'published' ? 'vc-tag vc-tag-ok' : 'vc-tag'}>{profile.status === 'published' ? '公開中' : '下書き'}</span>
          <span className="vc-hint">自動保存</span>
        </span>
      </div>
      <div className="vc-modes" role="tablist" aria-label="編集モード">
        {MODES.map(m => (
          <button key={m.key} type="button" role="tab" aria-selected={tab === m.key} onClick={() => goto(m.key)}>
            <b>{m.label}</b><span>{m.note}</span>
          </button>
        ))}
      </div>

      <div className="vc-editor" data-preview={preview} style={cardMode ? { gridTemplateColumns: 'minmax(0, 1fr)' } : undefined}>
        <div className="vc-pane vc-stack" role="tabpanel">
          {tab === 'content' && <ContentPane profile={profile} />}
          {tab === 'design' && <DesignPane profile={profile} values={shown.values} medium={medium} onMedium={setMedium} />}
          {tab === 'publish' && <PublishPane profile={profile} />}
        </div>
        {!cardMode && (
          <aside className="vc-preview" aria-label="プレビュー">
            <p className="vc-hint">他の人にはこう見えます</p>
            <ProfileWebView catalog={data.catalog} values={shown.values} communityIds={shown.communityIds}
              presentation={getPresentation(data, profile.id, 'web')} handle={profile.handle} />
          </aside>
        )}
      </div>

      {!cardMode && (
        <button type="button" className="vc-btn vc-btn-primary vc-preview-toggle" onClick={() => setPreview(!preview)}>
          {preview ? '編集に戻る' : 'プレビュー'}
        </button>
      )}
    </div>
  )
}
