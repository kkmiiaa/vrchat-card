'use client'

/**
 * カードの Web 表示。カードの背景と下地の上に、公開している全項目を章ごとの行で並べる。
 * 並べ方は「目次つき」（PC は左に目次）と「1列」。文字は画面幅で拡大縮小しない。
 */
import { OVERLAY_DEFAULT_V2, overlayComponent, type OverlayValue } from '@/blocks/overlay'
import type { CanonicalValue, Catalog, Field, Presentation, PublicCard } from '../contracts'
import { FONTS } from '../card/CardArtwork'
import { designById } from '../card/designs'
import { buildWebView, type CompositeKind, type Row, type RowPart } from '../card/cardWebView'
import { formatValue } from '../domain/values'

const Frame = overlayComponent.CardItem!

const labelOf = (field: Field, id: string) => field.options?.find(o => o.id === id)?.label ?? id
const list = (field: Field, value: CanonicalValue) =>
  Array.isArray(value) ? value.map(v => labelOf(field, v)) : [formatValue(field, value)]

function FieldBody({ field, value }: { field: Field; value: CanonicalValue }) {
  if (field.dataType === 'longText') return <p className="vw-text">{String(value)}</p>
  if (field.dataType === 'tags') {
    return <ul className="vw-chips">{list(field, value).map(v => <li key={v}>{v}</li>)}</ul>
  }
  if (field.dataType === 'number') return <p className="vw-number">{value}<small>{field.unit}</small></p>
  return <p>{list(field, value).join('・')}</p>
}

const STATUS_COLORS: Record<string, string> = { blue: '#60a5fa', green: '#4ade80', yellow: '#facc15', red: '#f87171' }

/** 印は選択肢の順（よい → よくない）で色を付ける */
const MARK_COLORS = ['#22c55e', '#22c55e', '#f59e0b', '#ef4444']

function Status({ parts }: { parts: RowPart[] }) {
  return (
    <ul className="vw-status">
      {parts.map(p => <li key={p.prop}><i style={{ background: STATUS_COLORS[p.prop] }} />{String(p.value)}</li>)}
    </ul>
  )
}

function Marks({ parts }: { parts: RowPart[] }) {
  return (
    <ul className="vw-marks">
      {parts.map(p => (
        <li key={p.prop}>
          <small>{p.prop}</small>
          <b style={{ color: MARK_COLORS[p.field.options?.findIndex(o => o.id === p.value) ?? -1] }}>{formatValue(p.field, p.value)}</b>
        </li>
      ))}
    </ul>
  )
}

const hourOf = (part: RowPart | undefined) => part ? parseInt(formatValue(part.field, part.value), 10) : null

function Activity({ parts }: { parts: RowPart[] }) {
  const byProp = Object.fromEntries(parts.map(p => [p.prop, p]))
  const days = byProp.days
  const text = (part: RowPart | undefined) => part ? formatValue(part.field, part.value) : '？'
  return (
    <>
      {days && (
        <ul className="vw-days">
          {days.field.options?.map(o => <li key={o.id} data-on={(days.value as string[]).includes(o.id)}>{o.label}</li>)}
        </ul>
      )}
      {([['weekday', '平日'], ['holiday', '休日']] as const).map(([span, label]) => {
        const start = byProp[`${span}Start`]
        const end = byProp[`${span}End`]
        if (!start && !end) return null
        const from = hourOf(start)
        const to = hourOf(end)
        // 日付をまたぐ場合は2本に分ける
        const segments = from === null || to === null ? [] : from <= to ? [[from, to]] : [[from, 24], [0, to]]
        return (
          <p key={span} className="vw-time">
            <span>{label}</span>
            <u>{segments.map(([a, b]) => <b key={a} style={{ left: `${a / 24 * 100}%`, width: `${(b - a) / 24 * 100}%` }} />)}</u>
            <em>{text(start)}〜{text(end)}</em>
          </p>
        )
      })}
    </>
  )
}

const COMPOSITE_BODIES: Record<CompositeKind, (props: { parts: RowPart[] }) => React.ReactNode> = {
  status: Status,
  marks: Marks,
  activity: Activity,
}

function RowBody({ row }: { row: Row }) {
  if (row.kind === 'field') return <FieldBody field={row.field} value={row.value} />
  const Body = COMPOSITE_BODIES[row.kind]
  return <Body parts={row.parts} />
}

function Contact({ field, value }: { field: Field; value: CanonicalValue }) {
  const text = formatValue(field, value)
  const href = field.dataType === 'url'
    ? text
    : field.linkTemplate?.replace('{value}', encodeURIComponent(text.replace(/^@/, '')))
  // 保存値が想定外でも javascript: などは開かせない
  const link = href && /^https?:\/\//i.test(href) ? href : null
  const body = (
    <>
      {field.icon
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={field.icon} alt={field.label} />
        : <small>{field.label}</small>}
      <span>{text.replace(/^https?:\/\//, '')}</span>
      <em>{link ? '開く' : 'コピー'}</em>
    </>
  )
  if (link) return <a className="vw-contact" href={link} target="_blank" rel="noopener noreferrer nofollow">{body}</a>
  const copy = async () => {
    await navigator.clipboard.writeText(text)
    window.dispatchEvent(new CustomEvent('vaacard:copied', { detail: `${text} をコピーしました` }))
  }
  return <button type="button" className="vw-contact" onClick={copy}>{body}</button>
}

export default function CardWebView({ catalog, card, presentation }: { catalog: Catalog; card: PublicCard; presentation: Presentation }) {
  const { values } = card
  const { identity: { avatar, title, summary }, contacts, chapters } = buildWebView(catalog, values, card.communityId, presentation.designId)
  const layout = presentation.webLayout ?? 'index'
  const frame = (designById(presentation.designId).definition?.overlayFixed ?? OVERLAY_DEFAULT_V2) as OverlayValue
  const chapterId = (i: number) => `chapter-${card.id}-${i}`

  return (
    <div className="vw" data-layout={layout} style={{ fontFamily: FONTS[presentation.theme.font] }}>
      {/* 下地はカードと同じ描画部品を使い、内容の高さに合わせて伸ばす */}
      <Frame value={{ ...frame, inset: { top: 0, right: 0, bottom: 0, left: 0 } }} ctx={undefined as never} />
      <div className="vw-body">
        <aside className="vw-identity">
          {avatar
            // eslint-disable-next-line @next/next/no-img-element
            ? <img className="vw-photo" src={String(values[avatar.id])} alt="" />
            : <div className="vw-photo" aria-hidden>Photo</div>}
          {title && <p className="vw-name">{String(values[title.id])}</p>}
          {summary && <p className="vw-summary">{String(values[summary.id])}</p>}
          {contacts.map(f => <Contact key={f.id} field={f} value={values[f.id]} />)}
          {layout === 'index' && chapters.length > 1 && (
            <nav className="vw-index" aria-label="目次">
              {chapters.map((c, i) => (
                <button key={c.label} type="button" onClick={() => document.getElementById(chapterId(i))?.scrollIntoView({ behavior: 'smooth' })}>{c.label}</button>
              ))}
            </nav>
          )}
        </aside>
        <div className="vw-chapters">
          {chapters.map((chapter, i) => (
            <section key={chapter.label} id={chapterId(i)}>
              <h2>{chapter.label}</h2>
              <dl>
                {chapter.rows.map(row => (
                  <div key={row.key} data-wide={row.kind === 'field' && row.field.dataType === 'longText'}>
                    <dt>{row.label}</dt>
                    <dd><RowBody row={row} /></dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
