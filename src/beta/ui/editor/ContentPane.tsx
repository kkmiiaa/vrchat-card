'use client'

/* eslint-disable @next/next/no-img-element */
import type { Card } from '../../contracts'
import { COMMON_SECTIONS } from '../../data/seed'
import { buildForm, type FormEntry } from '../../domain/form'
import { answeredValue } from '../../domain/values'
import { designById, designItems, designsFor, templateLabel } from '../../card/designs'
import { inputFor } from '../../inputs'
import BackgroundPicker from './BackgroundPicker'
import Progress, { countFilled } from './Progress'
import { cardItems, getPresentation, useBeta } from '../../store/store'

function FieldRow({ card, entry }: { card: Card; entry: FormEntry }) {
  const { actions } = useBeta()
  const { field } = entry
  const current = card.values[field.id]
  const { Component } = inputFor(field)
  const id = `f-${card.id}-${field.id}`

  return (
    <div className="vc-field" data-field={field.key}>
      <label className="vc-label" htmlFor={id}>
        {field.label}
      </label>
      {field.description && <p className="vc-hint">{field.description}</p>}
      <div className="vc-field-input">
        <Component key={id} id={id} field={field} value={answeredValue(current)}
          onChange={value => actions.setAnswer(card.id, field.id, value === null ? null : { state: 'answered', value })} />
      </div>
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

/** このカードで聞く項目。進み具合の表示にも使う */
export function useFormSections(card: Card) {
  const data = useBeta()
  return buildForm(data.catalog, COMMON_SECTIONS, card.communityId, card.values, cardItems(data, card.id))
}

export function CardProgress({ card }: { card: Card }) {
  const entries = useFormSections(card).flatMap(s => s.entries)
  return <Progress filled={countFilled(card, entries)} total={entries.length} />
}

export default function ContentPane({ card }: { card: Card }) {
  const sections = useFormSections(card)

  return (
    <>
      <TemplatePicker card={card} />
      <BackgroundPicker card={card} />
      <p className="vc-hint">すべて任意です。</p>

      {sections.map(section => (
        <section key={section.label} className="vc-panel">
          <h2 className="vc-h2 vc-row vc-between">
            {section.label}
            <span className="vc-hint">{countFilled(card, section.entries)} / {section.entries.length}</span>
          </h2>
          {section.entries.map(entry => <FieldRow key={entry.field.id} card={card} entry={entry} />)}
        </section>
      ))}
    </>
  )
}
