'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import type { Card, Template } from '@/beta/contracts'
import { MOCK_ACCOUNT_ID } from '@/beta/data/seed'
import { applyTemplate } from '@/beta/domain/presentation'
import { toPublicCard } from '@/beta/domain/search'
import { designById, designItems, designsFor } from '@/beta/card/designs'
import { getPresentation, useBeta } from '@/beta/store/store'
import { Dialog } from '@/beta/ui/parts'
import CardArtwork from '@/beta/card/CardArtwork'

export default function TemplatesPage() {
  const data = useBeta()
  const router = useRouter()
  const params = useSearchParams()
  const mine = data.cards.filter(p => p.accountId === MOCK_ACCOUNT_ID)
  const [cardId, setProfileId] = useState(params.get('card') ?? mine[0]?.id)
  const card = mine.find(p => p.id === cardId) ?? mine[0]
  const [tab, setTab] = useState<'official' | 'user'>('official')
  const [editing, setEditing] = useState<Template | null>(null)
  const [name, setName] = useState('')
  // このカードの界隈で使えるテンプレートだけを出す
  const usable = new Set(designsFor(card?.communityId ?? null).map(d => d.id))
  const list = data.templates.filter(t => t.owner === tab && t.medium === 'card' && usable.has(designById(t.designId).id))

  const apply = (template: Template, target: Card) => {
    data.actions.savePresentation(applyTemplate(getPresentation(data, target.id, template.medium), template))
    router.push(`/beta/edit/${target.id}?tab=design`)
  }

  return (
    <div className="vc-stack">
      <h1 className="vc-h1">テンプレート</h1>
      <p className="vc-lead">テンプレートは、カードの項目と見た目を決めます。使わなくてもカードは作れます。切り替えて無くなる項目は公開されませんが、入力した内容は残ります。</p>

      {card ? (
        <label className="vc-label">
          適用するカード
          <select className="vc-input" value={card.id} onChange={e => setProfileId(e.target.value)}>
            {mine.map(p => <option key={p.id} value={p.id}>{p.internalName}</option>)}
          </select>
        </label>
      ) : (
        <div><Link href="/beta/create" className="vc-btn vc-btn-primary">まずカードを作る</Link></div>
      )}

      <div className="vc-chips" role="group" aria-label="テンプレートの種類">
        <button type="button" className="vc-chip" aria-pressed={tab === 'official'} onClick={() => setTab('official')}>公式</button>
        <button type="button" className="vc-chip" aria-pressed={tab === 'user'} onClick={() => setTab('user')}>自分のテンプレート</button>
      </div>
      {list.length === 0 && <p className="vc-panel">編集画面の「見せ方」から、今のデザインを保存できます。</p>}

      <div className="vc-grid">
        {list.map(template => {
          const shown = card && toPublicCard({ ...card, status: 'published' }, designItems(designById(template.designId)))
          const values = shown?.values ?? {}
          const missing = template.blocks
            .filter(b => values[b.fieldId] === undefined)
            .flatMap(b => data.catalog.fields.find(f => f.id === b.fieldId)?.label ?? [])
          const presentation = applyTemplate(getPresentation(data, card?.id ?? '', template.medium), template)
          return (
            <article key={template.id} className="vc-panel vc-stack" style={{ gap: 8 }} aria-label={template.name}>
              <div aria-hidden style={{ height: 240, overflow: 'hidden', borderRadius: 12, pointerEvents: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CardArtwork catalog={data.catalog} values={values} presentation={presentation} />
              </div>
              <div className="vc-row vc-between">
                <h2 className="vc-h2">{template.name}</h2>
              </div>
              <p className="vc-lead">{template.description}</p>
              {template.communityIds.length > 0 && (
                <p className="vc-hint">おすすめ：{data.catalog.communities.filter(c => template.communityIds.includes(c.id)).map(c => c.label).join('、')}</p>
              )}
              {missing.length > 0 && <p className="vc-hint">未入力の項目（入れると表示されます）：{missing.join('、')}</p>}
              <div className="vc-row">
                <button type="button" className="vc-btn vc-btn-primary vc-btn-sm" disabled={!card} onClick={() => card && apply(template, card)}>このデザインを使う</button>
                {template.owner === 'user' && (
                  <button type="button" className="vc-btn vc-btn-sm" onClick={() => { setEditing(template); setName(template.name) }}>管理</button>
                )}
              </div>
            </article>
          )
        })}
      </div>

      <Dialog open={!!editing} onClose={() => setEditing(null)} title="テンプレートの管理">
        <input className="vc-input" aria-label="テンプレート名" value={name} maxLength={30} onChange={e => setName(e.target.value)} />
        <div className="vc-row">
          <button type="button" className="vc-btn vc-btn-primary" disabled={!name.trim()}
            onClick={() => { data.actions.renameTemplate(editing!.id, name.trim()); setEditing(null) }}>名前を変更</button>
          <button type="button" className="vc-btn vc-btn-danger"
            onClick={() => { data.actions.deleteTemplate(editing!.id); setEditing(null) }}>削除</button>
          <button type="button" className="vc-btn vc-btn-ghost" onClick={() => setEditing(null)}>閉じる</button>
        </div>
        <p className="vc-hint">削除しても、適用済みのカードの見た目は変わりません。</p>
      </Dialog>
    </div>
  )
}
