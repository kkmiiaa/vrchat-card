'use client'

/* eslint-disable @next/next/no-img-element */
import type { Card } from '../../contracts'
import { COMMON_SECTIONS } from '../../data/seed'
import { buildForm, type FormEntry } from '../../domain/form'
import { answeredValue } from '../../domain/values'
import { designById, designItems, designsFor, templateLabel } from '../../card/designs'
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

/** テンプレートで聞かれる項目が決まるので、項目より上で選ぶ */
function TemplatePicker({ card }: { card: Card }) {
  const data = useBeta()
  const { catalog, actions } = data
  const presentation = getPresentation(data, card.id, 'card')
  const current = designById(presentation.designId)
  const community = catalog.communities.find(c => c.id === card.communityId)
  // 入力済みだが、このテンプレートに無いので公開されない項目
  const items = designItems(current)
  const unused = items ? catalog.fields.filter(f => card.values[f.id]?.answer.state === 'answered' && !items.has(f.id)).map(f => f.label) : []

  return (
    <section className="vc-panel vc-stack">
      <h2 className="vc-h2">テンプレート</h2>
      <div className="vc-picks vc-picks-sm" role="group" aria-label="テンプレート">
        {designsFor(card.communityId).map(d => {
          const sample = d.sampleImage ?? community?.sampleImage
          return (
            <button key={d.id} type="button" className="vc-pick" aria-pressed={current.id === d.id} onClick={() => actions.savePresentation({ ...presentation, designId: d.id })}>
              {sample && <img src={sample} alt="" width={600} height={338} />}
              <strong>{templateLabel(d, community)}</strong>
            </button>
          )
        })}
      </div>
      <p className="vc-hint">テンプレートで、下の項目が変わります。入力した内容は消えません。</p>
      {unused.length > 0 && <p className="vc-hint">このテンプレートに無いので公開されません（入力は残ります）: {unused.join('、')}</p>}
    </section>
  )
}

export default function ContentPane({ card }: { card: Card }) {
  const data = useBeta()
  const { catalog } = data
  const sections = buildForm(catalog, COMMON_SECTIONS, card.communityId, card.values, cardItems(data, card.id))
  const entries = sections.flatMap(s => s.entries)
  const filled = entries.filter(e => card.values[e.field.id]?.answer.state === 'answered').length

  return (
    <>
      <TemplatePicker card={card} />
      <p className="vc-hint" aria-live="polite">すべて任意です。入力済み {filled} / {entries.length}。</p>

      {sections.map(section => (
        <section key={section.label} className="vc-panel">
          <h2 className="vc-h2">{section.label}</h2>
          {section.entries.map(entry => <FieldRow key={entry.field.id} card={card} entry={entry} />)}
        </section>
      ))}
    </>
  )
}
