'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { Card } from '../../contracts'
import { formatValue } from '../../domain/values'
import { cardItems, handleError, useBeta } from '../../store/store'
import ShareButtons from '../ShareButtons'

export default function PublishPane({ card }: { card: Card }) {
  const data = useBeta()
  const { catalog, cards, actions } = data
  const published = card.status === 'published'
  const [handle, setHandle] = useState(card.handle)
  const error = handleError(handle, cards, card.id)
  const items = cardItems(data, card.id)
  const title = catalog.fields.find(f => f.role === 'title')
  const named = !!title && card.values[title.id]?.answer.state === 'answered'
  const answered = catalog.fields.filter(f => card.values[f.id]?.answer.state === 'answered' && (!items || items.has(f.id)))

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
            : 'まだあなたにしか見えません。下の内容を確認して公開してください。'}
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
        <h2 className="vc-h2">だれに見せるか・検索に使うか</h2>
        <p className="vc-hint">「公開」はページと画像に出してよいか、「検索」はこの項目の条件で見つけてもらうかです。ページから隠した項目も、公開＋検索なら検索の対象になります。</p>
        <div className="vc-table-wrap">
          <table className="vc-table">
            <thead><tr><th>項目</th><th>公開</th><th>検索</th></tr></thead>
            <tbody>
              {answered.map(field => {
                const entry = card.values[field.id]
                if (entry.answer.state !== 'answered') return null
                const isPublic = entry.visibility === 'public'
                return (
                  <tr key={field.id}>
                    <td>
                      <b>{field.label}</b> {field.sensitivity === 'sensitive' && <span className="vc-tag">慎重に扱う項目</span>}
                      <div className="vc-hint">{field.dataType === 'image' ? '画像' : formatValue(field, entry.answer.value).slice(0, 40)}</div>
                    </td>
                    <td>
                      <label className="vc-check">
                        <input type="checkbox" aria-label={`${field.label}を公開`} checked={isPublic}
                          onChange={e => actions.setFieldPolicy(card.id, field.id, { visibility: e.target.checked ? 'public' : 'private' })} />
                      </label>
                    </td>
                    <td>
                      {field.searchPolicy === 'none' || field.sensitivity === 'sensitive' ? (
                        <span className="vc-hint">対象外</span>
                      ) : (
                        <label className="vc-check">
                          <input type="checkbox" aria-label={`${field.label}を検索に使う`} disabled={!isPublic} checked={isPublic && entry.searchable}
                            onChange={e => actions.setFieldPolicy(card.id, field.id, { searchable: e.target.checked })} />
                        </label>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {answered.length === 0 && <p className="vc-lead">入力した項目がここに並びます。</p>}
      </section>

      <section className="vc-panel">
        <h2 className="vc-h2">一覧と検索</h2>
        <label className="vc-check">
          <input type="checkbox" checked={card.listed} onChange={e => actions.updateCard(card.id, { listed: e.target.checked })} />
          プロフィールページと検索に載せる
        </label>
        <p className="vc-hint">載せないカードは、URLを知っている人だけが見られます。ほかのカードとも結び付きません。</p>
      </section>

      <form className="vc-panel vc-stack" onSubmit={e => { e.preventDefault(); if (!error) actions.updateCard(card.id, { handle }) }}>
        <label className="vc-label" htmlFor="pub-handle">URL</label>
        <div className="vc-affix">
          <span className="vc-hint">/beta/p/</span>
          <input id="pub-handle" className="vc-input" value={handle} autoCapitalize="none" aria-invalid={!!error}
            onChange={e => setHandle(e.target.value.toLowerCase())} />
        </div>
        {error && <span className="vc-error">{error}</span>}
        {published && handle !== card.handle && <span className="vc-error">変更すると、以前のURLは開けなくなります。</span>}
        <div><button type="submit" className="vc-btn" disabled={!!error || handle === card.handle}>URLを変更</button></div>
      </form>
    </>
  )
}
