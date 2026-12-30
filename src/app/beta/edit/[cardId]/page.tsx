'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { use, useRef, useState } from 'react'
import { MOCK_ACCOUNT_ID } from '@/beta/data/seed'
import { scopeOf } from '@/beta/domain/scope'
import { useBeta, publicCard } from '@/beta/store/store'
import ContentPane from '@/beta/ui/editor/ContentPane'
import DesignPane from '@/beta/ui/editor/DesignPane'
import CardActions from '@/beta/ui/editor/CardActions'
import WebPreview from '@/beta/ui/editor/WebPreview'
import CardPreview from '@/beta/ui/CardPreview'

const MODES = [
  { key: 'content', label: '内容', note: '何を伝えるか' },
  { key: 'design', label: '見せ方', note: '背景と表示' },
] as const

export default function EditPage({ params }: { params: Promise<{ cardId: string }> }) {
  const { cardId } = use(params)
  const data = useBeta()
  const router = useRouter()
  const search = useSearchParams()
  const tab = MODES.find(m => m.key === search.get('tab'))?.key ?? 'content'
  const [zoom, setZoom] = useState(false)
  const [view, setView] = useState<'card' | 'web'>('card')
  const [overflow, setOverflow] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  const card = data.cards.find(p => p.id === cardId && p.accountId === MOCK_ACCOUNT_ID)

  if (!card) {
    return (
      <div className="vc-stack">
        <p>このカードは編集できません。</p>
        <div><Link href="/beta/me" className="vc-btn">マイページへ</Link></div>
      </div>
    )
  }

  // プレビューは「公開したら他の人に見える内容」と同じにする
  const shown = publicCard(data, { ...card, status: 'published' })!
  const goto = (key: string) => {
    router.replace(`/beta/edit/${card.id}?tab=${key}`, { scroll: false })
  }

  return (
    <div className="vc-stack">
      <div className="vc-row vc-between">
        <h1 className="vc-h2">
          <input className="vc-input" aria-label="カードの管理名（自分だけに表示）" value={card.internalName} maxLength={30}
            onChange={e => data.actions.updateCard(card.id, { internalName: e.target.value })} />
        </h1>
        <span className="vc-row">
          <span className={card.status === 'published' ? 'vc-tag vc-tag-ok' : 'vc-tag'}>{scopeOf(card).label}</span>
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

      <div className="vc-editor">
        <div className="vc-pane vc-stack" role="tabpanel">
          {tab === 'content' && <ContentPane card={card} />}
          {tab === 'design' && <DesignPane card={card} onWebLayout={() => setView('web')} />}
        </div>
        <aside className="vc-preview" aria-label="プレビュー">
          <div className="vc-row vc-between vc-preview-head">
            <p className="vc-hint">他の人にはこう見えます</p>
            <div className="vc-chips" role="group" aria-label="プレビューの表示">
              {([['card', 'カード'], ['web', 'Web']] as const).map(([id, label]) => (
                <button key={id} type="button" className="vc-chip" aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>
              ))}
            </div>
          </div>
          {/* Web を見ている間も、画像の保存に使うのでカードは画面の外に残す */}
          <div className={view === 'web' ? 'vc-offstage' : undefined} aria-hidden={view === 'web' || undefined} inert={view === 'web'}>
            <button type="button" className="vc-preview-card" aria-label="カードを大きく見る" onClick={() => setZoom(true)}>
              <CardPreview card={card} values={shown.values} cardRef={cardRef} onOverflow={setOverflow} />
            </button>
          </div>
          {view === 'web' && <WebPreview card={shown} />}
          <CardActions card={card} cardRef={cardRef} overflow={overflow} />
        </aside>
      </div>

      {zoom && (
        <div className="vc-zoom" role="dialog" aria-label="カードを大きく表示" onClick={() => setZoom(false)}>
          <div><CardPreview card={card} values={shown.values} /></div>
        </div>
      )}
    </div>
  )
}
