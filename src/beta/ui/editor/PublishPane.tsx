'use client'

import Link from 'next/link'
import type { Card } from '../../contracts'
import { useBeta } from '../../store/store'
import ShareButtons from '../ShareButtons'

export default function PublishPane({ card }: { card: Card }) {
  const data = useBeta()
  const { catalog, actions } = data
  const published = card.status === 'published'
  const title = catalog.fields.find(f => f.role === 'title')
  const named = !!title && card.values[title.id]?.answer.state === 'answered'

  return (
    <>
      <section className="vc-panel vc-stack">
        <div className="vc-row vc-between">
          <h2 className="vc-h2">公開状態</h2>
          <span className={published ? 'vc-tag vc-tag-ok' : 'vc-tag'}>{published ? '公開中' : '下書き'}</span>
        </div>
        <p className="vc-lead">
          {published
            ? (card.listed ? 'URLを知っている人と、プロフィールページや検索から来た人が見られます。' : 'URLを知っている人だけが見られます。')
            : 'まだあなたにしか見えません。公開すると、入力した項目がページと画像に出ます。'}
        </p>
        <div className="vc-row">
          <button type="button" className={published ? 'vc-btn' : 'vc-btn vc-btn-primary'}
            disabled={!published && !named}
            onClick={() => actions.updateCard(card.id, { status: published ? 'draft' : 'published' })}>
            {published ? '非公開に戻す' : 'この内容で公開する'}
          </button>
          <Link href={`/beta/p/${card.handle}`} className="vc-btn">{published ? 'ページを見る' : '公開前に確認'}</Link>
        </div>
        {!published && !named && <p className="vc-error">公開するには、「内容」で名前を入れてください。</p>}
        {published && <div className="vc-row"><ShareButtons handle={card.handle} /></div>}
      </section>

      <section className="vc-panel">
        <h2 className="vc-h2">一覧と検索</h2>
        <label className="vc-check">
          <input type="checkbox" checked={card.listed} onChange={e => actions.updateCard(card.id, { listed: e.target.checked })} />
          プロフィールページと検索に載せる
        </label>
        <p className="vc-hint">載せないカードは、URLを知っている人だけが見られます。ほかのカードとも結び付きません。</p>
      </section>
    </>
  )
}
