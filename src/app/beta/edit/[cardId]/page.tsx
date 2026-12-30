'use client'

import Link from 'next/link'
import { use, useRef, useState } from 'react'
import { MOCK_ACCOUNT_ID } from '@/beta/data/seed'
import { scopeOf } from '@/beta/domain/scope'
import { useBeta, publicCard } from '@/beta/store/store'
import ContentPane, { CardProgress } from '@/beta/ui/editor/ContentPane'
import CardActions from '@/beta/ui/editor/CardActions'
import WebPreview from '@/beta/ui/editor/WebPreview'
import CardPreview from '@/beta/ui/CardPreview'

export default function EditPage({ params }: { params: Promise<{ cardId: string }> }) {
  const { cardId } = use(params)
  const data = useBeta()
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

  return (
    <div className="vc-stack">
      <div className="vc-row vc-between vc-editor-head">
        <h1 className="vc-sr">カードを編集</h1>
        <label className="vc-name">
          <span className="vc-hint">カードの名前（自分だけに表示）</span>
          <span className="vc-name-box">
            <input className="vc-input" value={card.internalName} maxLength={30}
              onChange={e => data.actions.updateCard(card.id, { internalName: e.target.value })} />
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" /></svg>
          </span>
        </label>
        <span className="vc-row">
          <span className={card.status === 'published' ? 'vc-tag vc-tag-ok' : 'vc-tag'}>{scopeOf(card).label}</span>
          <span className="vc-hint">自動保存</span>
        </span>
      </div>

      <div className="vc-editor">
        <div className="vc-pane vc-stack">
          <ContentPane card={card} />
        </div>
        <aside className="vc-preview" aria-label="プレビュー">
          <div className="vc-modes" role="tablist" aria-label="プレビューの表示">
            {([['card', 'カード表示', '画像で保存する見た目'], ['web', 'Web表示', 'URL を開いた見た目']] as const).map(([id, label, note]) => (
              <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)}>
                <b>{label}</b><span>{note}</span>
              </button>
            ))}
          </div>
          {/* Web を見ている間も、画像の保存に使うのでカードは画面の外に残す */}
          <div className={view === 'web' ? 'vc-offstage' : undefined} aria-hidden={view === 'web' || undefined} inert={view === 'web'}>
            <button type="button" className="vc-preview-card" aria-label="カードを大きく見る" onClick={() => setZoom(true)}>
              <CardPreview card={card} values={shown.values} cardRef={cardRef} onOverflow={setOverflow} />
            </button>
          </div>
          {view === 'web' && <WebPreview card={shown} />}
          <CardProgress card={card} />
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
