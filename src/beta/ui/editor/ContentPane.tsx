'use client'

import type { Profile } from '../../contracts'
import { COMMON_SECTIONS } from '../../data/seed'
import { buildForm, type FormEntry } from '../../domain/form'
import { answeredValue } from '../../domain/values'
import { inputFor } from '../../inputs'
import { useBeta } from '../../store/store'

function FieldRow({ profile, entry }: { profile: Profile; entry: FormEntry }) {
  const { catalog, actions } = useBeta()
  const { field } = entry
  const current = profile.values[field.id]
  const declined = current?.answer.state === 'declined'
  const { Component } = inputFor(field)
  const id = `f-${profile.id}-${field.id}`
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
            onClick={() => actions.setAnswer(profile.id, field.id, declined ? null : { state: 'declined' })}>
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
            onChange={value => actions.setAnswer(profile.id, field.id, value === null ? null : { state: 'answered', value })} />
        </div>
      )}
      {field.sensitivity === 'sensitive' && <p className="vc-hint">この項目は、公開設定で許可するまで非公開です。</p>}
    </div>
  )
}

export default function ContentPane({ profile }: { profile: Profile }) {
  const { catalog, actions } = useBeta()
  const communityIds = profile.communities.map(c => c.communityId)
  const sections = buildForm(catalog, COMMON_SECTIONS, communityIds, profile.values)
  const entries = sections.flatMap(s => s.entries)
  const filled = entries.filter(e => profile.values[e.field.id]?.answer.state === 'answered').length

  return (
    <>
      <section className="vc-panel vc-stack">
        <h2 className="vc-h2">使う界隈</h2>
        <div className="vc-chips">
          {catalog.communities.filter(c => c.lifecycle === 'active' || communityIds.includes(c.id)).map(c => {
            const on = communityIds.includes(c.id)
            return (
              <button key={c.id} type="button" className="vc-chip" aria-pressed={on}
                onClick={() => actions.updateProfile(profile.id, {
                  communities: on
                    ? profile.communities.filter(x => x.communityId !== c.id)
                    : [...profile.communities, { communityId: c.id, visibility: 'public' }],
                })}>
                {c.emoji} {c.label}
              </button>
            )
          })}
        </div>
        <p className="vc-hint">界隈を外しても、入力した内容は消えません。</p>
        <p className="vc-hint" aria-live="polite">入力済み {filled} / {entries.length} 項目（すべて任意です）</p>
      </section>

      {sections.map(section => (
        <section key={section.label} className="vc-panel">
          <h2 className="vc-h2">{section.label}</h2>
          {section.entries.map(entry => <FieldRow key={entry.field.id} profile={profile} entry={entry} />)}
        </section>
      ))}
    </>
  )
}
