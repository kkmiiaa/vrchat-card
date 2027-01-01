'use client'

/** 公開の範囲を選んで、共有する */
import Link from 'next/link'
import type { Card } from '../contracts'
import { SCOPES, scopeOf } from '../domain/scope'
import { useBeta } from '../store/store'
import { Dialog } from './parts'
import ShareButtons from './ShareButtons'

export default function ShareDialog({ card, open, onClose }: { card: Card; open: boolean; onClose: () => void }) {
  const { catalog, actions } = useBeta()
  const current = scopeOf(card).id
  const published = current !== 'private'
  const title = catalog.fields.find(f => f.role === 'title')
  const named = !!title && card.values[title.id]?.answer.state === 'answered'

  return (
    <Dialog open={open} onClose={onClose} title="公開の範囲">
      <div className="vc-stack" role="radiogroup" aria-label="公開の範囲">
        {SCOPES.map(s => (
          <label key={s.id} className="vc-scope">
            <input type="radio" name={`scope-${card.id}`} aria-label={s.label} checked={current === s.id}
              disabled={s.id !== 'private' && !named} onChange={() => actions.updateCard(card.id, s.patch)} />
            <span><b>{s.label}</b><span className="vc-hint">{s.note}</span></span>
          </label>
        ))}
      </div>
      {!named && <p className="vc-error">公開するには、名前を入れてください。</p>}
      <p className="vc-hint">公開すると、入力した項目はすべてページと画像に出ます。</p>
      <p className="vc-hint">/beta/p/{card.handle}</p>
      <div className="vc-row">
        {published && <ShareButtons path={`/beta/p/${card.handle}`} name={card.handle} />}
        <Link href={`/beta/p/${card.handle}`} className="vc-btn">{published ? 'ページを見る' : '公開前に確認'}</Link>
      </div>
      <button type="button" className="vc-btn vc-btn-ghost" onClick={onClose}>閉じる</button>
    </Dialog>
  )
}
