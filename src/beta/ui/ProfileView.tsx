/**
 * プロフィールの表示。公開ページ・編集プレビュー・画像カードで共用する。
 * 受け取った values だけを描く（非公開の値は呼び出し側で除いておく）。
 */
import { forwardRef } from 'react'
import type { CanonicalValue, Catalog, Presentation, PresentationBlock, Theme } from '../contracts'
import { resolveBlocks } from '../domain/presentation'
import { rendererFor } from '../renderers'

const FONTS: Record<Theme['font'], string> = {
  sans: 'var(--font-nunito), var(--font-noto-sans-jp), sans-serif',
  rounded: '"Hiragino Maru Gothic ProN", var(--font-nunito), var(--font-noto-sans-jp), sans-serif',
  serif: '"Hiragino Mincho ProN", "Yu Mincho", serif',
  mono: 'ui-monospace, "SFMono-Regular", Menlo, var(--font-noto-sans-jp), monospace',
}

export function themeStyle(theme: Theme): React.CSSProperties {
  return {
    '--p-bg': theme.background,
    '--p-surface': theme.surface,
    '--p-text': theme.text,
    '--p-sub': theme.subText,
    '--p-accent': theme.accent,
    '--p-radius': `${theme.radius}px`,
    fontFamily: FONTS[theme.font],
  } as React.CSSProperties
}

type Props = {
  catalog: Catalog
  values: Record<string, CanonicalValue>
  communityIds: string[]
  presentation: Presentation
  handle: string
}

function useParts({ catalog, values, communityIds, presentation }: Props) {
  const byRole = (role: string) => {
    const f = catalog.fields.find(x => x.role === role && values[x.id] !== undefined)
    return f ? String(values[f.id]) : null
  }
  const blocks = resolveBlocks(presentation, catalog, Object.keys(values)).filter(b => !b.hidden)
  const communities = catalog.communities.filter(c => communityIds.includes(c.id))
  return { title: byRole('title'), avatar: byRole('avatar'), summary: byRole('summary'), blocks, communities }
}

function Header({ title, avatar, summary, communities, handle }: ReturnType<typeof useParts> & { handle: string }) {
  return (
    <header className="vp-header">
      <div className="vp-avatar">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {avatar ? <img src={avatar} alt="" /> : <span aria-hidden>{[...(title ?? handle)][0]?.toUpperCase()}</span>}
      </div>
      <div className="vp-heading">
        <h1 className="vp-name">{title ?? handle}</h1>
        {summary && <p className="vp-summary">{summary}</p>}
        {communities.length > 0 && (
          <ul className="vp-communities">
            {communities.map(c => <li key={c.id}>{c.emoji} {c.label}</li>)}
          </ul>
        )}
      </div>
    </header>
  )
}

function Blocks({ blocks, catalog, values, medium }: { blocks: PresentationBlock[]; catalog: Catalog; values: Props['values']; medium: Presentation['medium'] }) {
  return (
    <div className="vp-blocks">
      {blocks.map(block => {
        const field = catalog.fields.find(f => f.id === block.fieldId)
        if (!field) return null
        const { Component } = rendererFor(field, block.rendererKey, medium)
        return (
          <section key={block.fieldId} className="vp-block" data-width={block.width}>
            <h2>{field.label}</h2>
            <Component field={field} value={values[field.id]} medium={medium} />
          </section>
        )
      })}
    </div>
  )
}

export function ProfileWebView(props: Props) {
  const parts = useParts(props)
  return (
    <article className="vp vp-web" style={themeStyle(props.presentation.theme)}>
      <Header {...parts} handle={props.handle} />
      <Blocks blocks={parts.blocks} catalog={props.catalog} values={props.values} medium="web" />
      {parts.blocks.length === 0 && !parts.summary && <p className="vp-empty">まだ項目がありません</p>}
    </article>
  )
}

export const CARD_SIZE = {
  landscape: { width: 900, height: 506 },
  portrait: { width: 600, height: 900 },
} as const

/** 固定サイズの画像カード。body の溢れは呼び出し側が ref の子 .vp-card-body で検出する */
export const ProfileCardView = forwardRef<HTMLDivElement, Props & { footer: string }>(function ProfileCardView(props, ref) {
  const parts = useParts(props)
  const { orientation, theme } = props.presentation
  return (
    <div ref={ref} className="vp vp-card" data-orientation={orientation} style={{ ...themeStyle(theme), ...CARD_SIZE[orientation] }}>
      <Header {...parts} handle={props.handle} />
      <div className="vp-card-body">
        <Blocks blocks={parts.blocks} catalog={props.catalog} values={props.values} medium="card" />
      </div>
      <footer className="vp-card-footer">{props.footer}</footer>
    </div>
  )
})
