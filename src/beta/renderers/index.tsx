/**
 * Renderer レジストリ。値の型に対応し、保存値は書き換えない。
 * 色はプロフィールのテーマ（CSS 変数）を参照する。
 */
import type { CanonicalValue, DataTypeKey, Field, Medium } from '../contracts'
import { formatValue } from '../domain/values'

export type RendererProps = { field: Field; value: CanonicalValue; medium: Medium }

export type RendererDef = {
  key: string
  label: string
  accepts: DataTypeKey[]
  media: Medium[]
  Component: (props: RendererProps) => React.ReactNode
}

const TEXTUAL: DataTypeKey[] = ['shortText', 'longText', 'number', 'boolean', 'singleChoice', 'multiChoice', 'tags', 'handle', 'url']

const items = (field: Field, value: CanonicalValue): string[] =>
  Array.isArray(value)
    ? value.map(v => field.options?.find(o => o.id === v)?.label ?? v)
    : [formatValue(field, value)]

const percent = (field: Field, value: number) => {
  const { min = 0, max = 100 } = field.constraints ?? {}
  return max > min ? ((value - min) / (max - min)) * 100 : 0
}

export const RENDERERS: RendererDef[] = [
  {
    key: 'text', label: 'テキスト', accepts: TEXTUAL, media: ['web', 'card'],
    Component: ({ field, value }) => <p className="vp-text">{formatValue(field, value)}</p>,
  },
  {
    key: 'paragraph', label: '文章', accepts: ['shortText', 'longText'], media: ['web', 'card'],
    Component: ({ value }) => <p className="vp-paragraph">{String(value)}</p>,
  },
  {
    key: 'big', label: '大きく', accepts: ['shortText', 'number', 'singleChoice'], media: ['web', 'card'],
    Component: ({ field, value }) => <p className="vp-big">{formatValue(field, value)}</p>,
  },
  {
    key: 'chips', label: 'タグ', accepts: ['multiChoice', 'tags', 'singleChoice'], media: ['web', 'card'],
    Component: ({ field, value }) => (
      <ul className="vp-chips">{items(field, value).map(v => <li key={v}>{v}</li>)}</ul>
    ),
  },
  {
    key: 'list', label: 'リスト', accepts: ['multiChoice', 'tags'], media: ['web', 'card'],
    Component: ({ field, value }) => (
      <ul className="vp-list">{items(field, value).map(v => <li key={v}>{v}</li>)}</ul>
    ),
  },
  {
    key: 'ring', label: '円ゲージ', accepts: ['number'], media: ['web', 'card'],
    // 背景が半透明やグラデーションのテーマでも崩れないよう SVG で描く
    Component: ({ field, value }) => (
      <div className="vp-ring">
        <svg viewBox="0 0 36 36" aria-hidden>
          <circle cx="18" cy="18" r="15.9155" fill="none" stroke="var(--p-sub)" strokeOpacity="0.25" strokeWidth="3.6" />
          <circle cx="18" cy="18" r="15.9155" fill="none" stroke="var(--p-accent)" strokeWidth="3.6"
            strokeDasharray={`${percent(field, Number(value))} 100`} transform="rotate(-90 18 18)" />
        </svg>
        <span>{formatValue(field, value)}</span>
      </div>
    ),
  },
  {
    key: 'bar', label: 'バー', accepts: ['number'], media: ['web', 'card'],
    Component: ({ field, value }) => (
      <div className="vp-bar-row">
        <div className="vp-bar"><i style={{ width: `${percent(field, Number(value))}%` }} /></div>
        <span>{formatValue(field, value)}</span>
      </div>
    ),
  },
  {
    key: 'badge', label: 'バッジ', accepts: ['boolean', 'singleChoice'], media: ['web', 'card'],
    Component: ({ field, value }) => (
      <span className="vp-badge" data-off={value === false}>
        {typeof value === 'boolean' ? `${field.label}：${value ? 'はい' : 'いいえ'}` : formatValue(field, value)}
      </span>
    ),
  },
  {
    key: 'account', label: 'アカウント', accepts: ['handle'], media: ['web', 'card'],
    Component: ({ value }) => <p className="vp-text">@{String(value)}</p>,
  },
  {
    key: 'link', label: 'リンク', accepts: ['url'], media: ['web', 'card'],
    Component: ({ value, medium }) => {
      const url = String(value)
      // 保存値が想定外でも javascript: などは開かせない
      if (medium === 'card' || !/^https?:\/\//i.test(url)) return <p className="vp-text">{url}</p>
      return <a className="vp-link" href={url} target="_blank" rel="noopener noreferrer nofollow">{url.replace(/^https?:\/\//, '')}</a>
    },
  },
]

export function renderersFor(field: Field, medium: Medium): RendererDef[] {
  return RENDERERS.filter(r => r.accepts.includes(field.dataType) && r.media.includes(medium))
}

export function rendererFor(field: Field, key: string, medium: Medium): RendererDef {
  const candidates = renderersFor(field, medium)
  return candidates.find(r => r.key === key) ?? candidates.find(r => r.key === field.defaultRenderer) ?? candidates[0]
}
