'use client'

/**
 * Web プロフィール。固定の枠を持たず、公開している全項目を項目の量に合わせて流す。
 * 分岐は項目の役割と Data Type だけで行う。
 */
import { COMMON_SECTIONS } from '../data/seed'
import type { CanonicalValue, Catalog, Field, PublicProfile } from '../contracts'
import { buildForm } from '../domain/form'
import { formatValue } from '../domain/values'
import { rendererFor } from '../renderers'

const isContact = (field: Field) => field.dataType === 'handle' || field.dataType === 'url'

function Contact({ field, value }: { field: Field; value: CanonicalValue }) {
  const text = formatValue(field, value)
  const href = field.dataType === 'url'
    ? text
    : field.linkTemplate?.replace('{value}', encodeURIComponent(text.replace(/^@/, '')))
  const body = <><small>{field.label}</small>{text.replace(/^https?:\/\//, '')}</>

  // 保存値が想定外でも javascript: などは開かせない
  if (href && /^https?:\/\//i.test(href)) {
    return <a className="vc-web-chip" href={href} target="_blank" rel="noopener noreferrer nofollow">{body}<span aria-hidden>↗</span></a>
  }
  const copy = async () => {
    await navigator.clipboard.writeText(text)
    window.dispatchEvent(new CustomEvent('vaacard:copied', { detail: `${text} をコピーしました` }))
  }
  return <button type="button" className="vc-web-chip" onClick={copy}>{body}<span aria-hidden>⧉</span></button>
}

export default function WebProfile({ catalog, profile }: { catalog: Catalog; profile: PublicProfile }) {
  const { values, communityIds } = profile
  const byRole = (role: Field['role']) => catalog.fields.find(f => f.role === role && values[f.id] !== undefined)
  const [avatar, title, summary] = [byRole('avatar'), byRole('title'), byRole('summary')]
  const communities = catalog.communities.filter(c => communityIds.includes(c.id))

  // 見出しに使った項目を除き、公開している値だけを入力フォームと同じ区分で並べる
  const heading = new Set([avatar?.id, title?.id, summary?.id])
  // 退役した項目なども落とさないよう、値があることを buildForm に伝える
  const answered = Object.fromEntries(Object.keys(values).map(id => [id, { answer: { state: 'answered' } }])) as Parameters<typeof buildForm>[3]
  const sections = buildForm(catalog, COMMON_SECTIONS, communityIds, answered)
    .map(s => ({ label: s.label, fields: s.entries.map(e => e.field).filter(f => values[f.id] !== undefined && !heading.has(f.id)) }))
  const contacts = sections.flatMap(s => s.fields.filter(isContact))
  const panels = sections
    .map(s => ({ ...s, fields: s.fields.filter(f => !isContact(f)) }))
    .filter(s => s.fields.length > 0)

  return (
    <div className="vc-web">
      <header className="vc-web-head">
        {avatar && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={String(values[avatar.id])} alt="" />
        )}
        {title && <p className="vc-web-name">{String(values[title.id])}</p>}
        {summary && <p>{String(values[summary.id])}</p>}
        {communities.length > 0 && (
          <ul>{communities.map(c => <li key={c.id}>{c.emoji} {c.label}</li>)}</ul>
        )}
      </header>

      {contacts.length > 0 && (
        <div className="vc-web-contacts">{contacts.map(f => <Contact key={f.id} field={f} value={values[f.id]} />)}</div>
      )}

      <div className="vc-web-flow">
        {panels.map((section, i) => (
          <section key={section.label} className="vc-web-panel" style={{ animationDelay: `${i * 70}ms` }}>
            <h2>{section.label}</h2>
            <dl>
              {section.fields.map(field => {
                const { Component } = rendererFor(field, field.defaultRenderer, 'web')
                return (
                  <div key={field.id} data-wide={field.dataType === 'longText' || field.dataType === 'tags' || field.dataType === 'multiChoice'}>
                    <dt>{field.label}</dt>
                    <dd><Component field={field} value={values[field.id]} medium="web" /></dd>
                  </div>
                )
              })}
            </dl>
          </section>
        ))}
      </div>
    </div>
  )
}
