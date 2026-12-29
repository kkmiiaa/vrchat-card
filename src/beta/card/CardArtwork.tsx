'use client'

/** プロフィールのカード。現行のカードレンダラーで描き、親の幅に合わせて縮小する。 */
import { useLayoutEffect, useRef, useState } from 'react'
import { getComponent } from '@/blocks/registry'
import type { BackgroundValue } from '@/blocks/types'
import GenericCardRenderer from '@/components/GenericCardRenderer'
import { fontMap } from '@/lib/fontMap'
import { CARD_LANDSCAPE_HEIGHT, CARD_LANDSCAPE_WIDTH, CARD_PORTRAIT_HEIGHT, CARD_PORTRAIT_WIDTH } from '@/lib/cardDimensions'
import type { CanonicalValue, Catalog, Presentation } from '../contracts'
import { resolveBlocks } from '../domain/presentation'
import { designById } from './designs'
import { standardDesign } from './standard'
import { toCardValues } from './values'

export const FONTS: Record<Presentation['theme']['font'], string> = {
  sans: 'var(--font-nunito), var(--font-noto-sans-jp), sans-serif',
  rounded: fontMap.rounded.style.fontFamily,
  serif: '"Hiragino Mincho ProN", "Yu Mincho", serif',
  mono: 'ui-monospace, "SFMono-Regular", Menlo, monospace',
}

export const cardSize = (orientation: Presentation['orientation']) =>
  orientation === 'landscape'
    ? { width: CARD_LANDSCAPE_WIDTH, height: CARD_LANDSCAPE_HEIGHT }
    : { width: CARD_PORTRAIT_WIDTH, height: CARD_PORTRAIT_HEIGHT }

/** この幅より狭い画面には、スマホ向けの縦カードを出す */
const NARROW = 600

/** 置き場所の幅に合わせて、縦（スマホ向け）か横（PC・画像向け）を選ぶ */
export function useFittingOrientation(ref: React.RefObject<HTMLElement | null>): Presentation['orientation'] {
  const [orientation, setOrientation] = useState<Presentation['orientation']>('landscape')
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => setOrientation(el.clientWidth < NARROW ? 'portrait' : 'landscape')
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return orientation
}

/** カードの定義と、枠に入る Field の対応 */
export function resolveCard(catalog: Catalog, values: Record<string, CanonicalValue>, presentation: Presentation) {
  const design = designById(presentation.designId)
  return design.definition
    ? { fixed: true, definition: design.definition, slots: design.slots, defaultSurface: design.defaultSurface }
    : { fixed: false, defaultSurface: undefined, ...standardDesign(catalog, resolveBlocks(presentation, catalog, Object.keys(values)), presentation.theme, !!presentation.background) }
}

/** 背景を選んでいないとき、固定デザインは現行と同じ初期背景、おまかせはテーマの背景 */
export function cardBackground(presentation: Presentation): BackgroundValue {
  if (presentation.background) return { type: 'image', value: presentation.background }
  return designById(presentation.designId).definition
    ? (getComponent('background')!.defaultValue as BackgroundValue)
    : { type: 'color', value: presentation.theme.background }
}

type Props = {
  catalog: Catalog
  /** 表示してよい値だけを渡す */
  values: Record<string, CanonicalValue>
  presentation: Presentation
  maxWidth?: number
  /** 書き出し用の原寸ノード */
  cardRef?: React.Ref<HTMLDivElement>
  /** 内容がカードからはみ出したか（自動レイアウトのみ判定する） */
  onOverflow?: (overflow: boolean) => void
  /** 共有ページ用: 項目をクリック・コピーでき、背景はページ側が敷く */
  interactive?: boolean
}

export default function CardArtwork({ catalog, values, presentation, maxWidth, cardRef, onOverflow, interactive }: Props) {
  const boxRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [height, setHeight] = useState(0)

  const hidden = new Set(presentation.blocks.filter(b => b.hidden).map(b => b.fieldId))
  const { fixed, definition, slots, defaultSurface } = resolveCard(catalog, values, presentation)
  const visible = Object.fromEntries(Object.entries(values).filter(([id]) => !hidden.has(id)))
  // 重ねる下地は、指定がなければ現行と同じ初期値を使う（余白の計算にも必要）
  const overlay = definition.overlayKey && !definition.overlayFixed ? getComponent(definition.overlayKey)?.defaultValue : undefined
  const blockValues = {
    ...(overlay ? { [definition.overlayKey!]: overlay } : {}),
    ...toCardValues(definition, slots, catalog.fields, visible),
  }

  const background = cardBackground(presentation)

  const size = cardSize(presentation.orientation)
  const orientation = presentation.orientation === 'landscape' ? 'card' : 'web'

  useLayoutEffect(() => {
    const box = boxRef.current
    const stage = stageRef.current
    if (!box || !stage) return
    const measure = () => {
      setWidth(Math.min(box.clientWidth, maxWidth ?? Infinity))
      setHeight(stage.offsetHeight)
      if (!fixed) {
        const content = stage.firstElementChild?.lastElementChild
        onOverflow?.(!!content && content.scrollHeight > content.clientHeight + 1)
      } else {
        onOverflow?.(false)
      }
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    observer.observe(stage)
    // Web フォントの読み込みで高さが変わるため測り直す
    document.fonts.ready.then(measure)
    return () => observer.disconnect()
  })

  const scale = width / size.width

  return (
    <div ref={boxRef} style={{ width: '100%' }}>
      <div style={{ width, height: height * scale, overflow: 'hidden', margin: '0 auto', borderRadius: 20 * scale, boxShadow: interactive ? undefined : '0 8px 24px rgba(14,116,144,0.16)' }}>
        <div ref={stageRef} style={{ width: size.width, transform: `scale(${scale})`, transformOrigin: 'top left', textAlign: 'left' }}>
          <GenericCardRenderer
            ref={cardRef}
            definition={definition}
            defaultSurface={defaultSurface}
            values={blockValues}
            orientation={orientation}
            fontFamily={FONTS[presentation.theme.font]}
            background={background}
            isInteractive={interactive}
            transparentBackground={interactive}
          />
        </div>
      </div>
    </div>
  )
}
