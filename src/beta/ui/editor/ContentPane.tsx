'use client'

import type { Card } from '../../contracts'
import { COMMON_SECTIONS } from '../../data/seed'
import { buildForm, type FormEntry } from '../../domain/form'
import { answeredValue } from '../../domain/values'
import { designById } from '../../card/designs'
import { inputFor } from '../../inputs'
import { cardItems, getPresentation, useBeta } from '../../store/store'

function FieldRow({ card, entry }: { card: Card; entry: FormEntry }) {
  const { catalog, actions } = useBeta()
  const { field } = entry
  const current = card.values[field.id]
  const declined = current?.answer.state === 'declined'
  const { Component } = inputFor(field)
  const id = `f-${card.id}-${field.id}`
  const tags = catalog.communities.filter(c => entry.communityIds.includes(c.id))

  return (
    <div className="vc-field" data-declined={declined} data-field={field.key}>
      <div className="vc-row vc-between">
        <label className="vc-label" htmlFor={id}>
          {field.label}{' '}
          {entry.recommendation === 'recommended' && <span className="vc-tag vc-tag-accent">おすすめ</span>}{' '}
          {tags.map(c => <span key={c.id} className="vc-tag">{c.emoji} {c.label}</span>)}{' '}
          {current?.visibility === 'private' && current.answer.state === 'answered' && <span className="vc-tag">🔒 非公開</span>}
        </label>
        {field.role !== 'title' && (
          <button type="button" className="vc-btn vc-btn-ghost vc-btn-sm" aria-pressed={declined}
            onClick={() => actions.setAnswer(card.id, field.id, declined ? null : { state: 'declined' })}>
            {declined ? '回答する' : '回答しない'}
          </button>
        )}
      </div>
      {field.description && <p className="vc-hint">{field.description}</p>}
      {declined ? (
        <p className="vc-hint">「回答しない」を選んでいます。</p>
      ) : (
        <div className="vc-field-input">
          <Component key={id} id={id} field={field} value={answeredValue(current)}
            onChange={value => actions.setAnswer(card.id, field.id, value === null ? null : { state: 'answered', value })} />
        </div>
      )}
      {field.sensitivity === 'sensitive' && <p className="vc-hint">この項目は、公開設定で許可するまで非公開です。</p>}
    </div>
  )
}

export default function ContentPane({ card }: { card: Card }) {
  const data = useBeta()
  const { catalog } = data
  const template = designById(getPresentation(data, card.id, 'card').designId)
  const community = catalog.communities.find(c => c.id === card.communityId)
  const sections = buildForm(catalog, COMMON_SECTIONS, card.communityId, card.values, cardItems(data, card.id))
  const entries = sections.flatMap(s => s.entries)
  const filled = entries.filter(e => card.values[e.field.id]?.answer.state === 'answered').length

  return (
    <>
      <section className="vc-panel vc-stack">
        <h2 className="vc-h2">{community ? `${community.emoji} ${community.label} のカード` : '界隈を選ばないカード'}</h2>
        <p className="vc-hint">1枚のカードは1つの界隈用です。ほかの界隈では、別のカードを作ります。</p>
        <p className="vc-hint">聞かれる項目は、テンプレート「{template.label}」で決まります。「見せ方」で変えられます。</p>
        <p className="vc-hint" aria-live="polite">入力済み {filled} / {entries.length} 項目（すべて任意です）</p>
      </section>

      {sections.map(section => (
        <section key={section.label} className="vc-panel">
          <h2 className="vc-h2">{section.label}</h2>
          {section.entries.map(entry => <FieldRow key={entry.field.id} card={card} entry={entry} />)}
        </section>
      ))}
    </>
  )
}
