'use client'

/** プロフィールのカード。現行のカードレンダラーで描き、親の幅に合わせて縮小する。 */
import { useLayoutEffect, useRef, useState } from 'react'
import { getComponent } from '@/blocks/registry'
import GenericCardRenderer from '@/components/GenericCardRenderer'
import { CARD_LANDSCAPE_HEIGHT, CARD_LANDSCAPE_WIDTH, CARD_PORTRAIT_HEIGHT, CARD_PORTRAIT_WIDTH } from '@/lib/cardDimensions'
import type { CanonicalValue, Catalog, Presentation } from '../contracts'
import { resolveBlocks } from '../domain/presentation'
import { designById } from './designs'
import { standardDesign } from './standard'
import { toCardValues } from './values'

const FONTS: Record<Presentation['theme']['font'], string> = {
  sans: 'var(--font-nunito), var(--font-noto-sans-jp), sans-serif',
  rounded: '"Hiragino Maru Gothic ProN", var(--font-nunito), var(--font-noto-sans-jp), sans-serif',
  serif: '"Hiragino Mincho ProN", "Yu Mincho", serif',
  mono: 'ui-monospace, "SFMono-Regular", Menlo, monospace',
}

export const cardSize = (orientation: Presentation['orientation']) =>
  orientation === 'landscape'
    ? { width: CARD_LANDSCAPE_WIDTH, height: CARD_LANDSCAPE_HEIGHT }
    : { width: CARD_PORTRAIT_WIDTH, height: CARD_PORTRAIT_HEIGHT }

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
}

export default function CardArtwork({ catalog, values, presentation, maxWidth, cardRef, onOverflow }: Props) {
  const boxRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [height, setHeight] = useState(0)

  const design = designById(presentation.designId)
  const hidden = new Set(presentation.blocks.filter(b => b.hidden).map(b => b.fieldId))
  const { definition, slots } = design.definition
    ? { definition: design.definition, slots: design.slots }
    : standardDesign(catalog, resolveBlocks(presentation, catalog, Object.keys(values)), presentation.theme, !!presentation.background)
  const visible = Object.fromEntries(Object.entries(values).filter(([id]) => !hidden.has(id)))
  // 重ねる下地は、指定がなければ現行と同じ初期値を使う（余白の計算にも必要）
  const overlay = definition.overlayKey && !definition.overlayFixed ? getComponent(definition.overlayKey)?.defaultValue : undefined
  const blockValues = {
    ...(overlay ? { [definition.overlayKey!]: overlay } : {}),
    ...toCardValues(definition, slots, catalog.fields, visible),
  }

  const size = cardSize(presentation.orientation)
  const orientation = presentation.orientation === 'landscape' ? 'card' : 'web'

  useLayoutEffect(() => {
    const box = boxRef.current
    const stage = stageRef.current
    if (!box || !stage) return
    const measure = () => {
      setWidth(Math.min(box.clientWidth, maxWidth ?? Infinity))
      setHeight(stage.offsetHeight)
      if (!design.definition) {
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
      <div style={{ width, height: height * scale, overflow: 'hidden', margin: '0 auto', borderRadius: 20 * scale, boxShadow: '0 8px 24px rgba(14,116,144,0.16)' }}>
        <div ref={stageRef} style={{ width: size.width, transform: `scale(${scale})`, transformOrigin: 'top left', textAlign: 'left' }}>
          <GenericCardRenderer
            ref={cardRef}
            definition={definition}
            values={blockValues}
            orientation={orientation}
            fontFamily={FONTS[presentation.theme.font]}
            background={
              presentation.background
                ? { type: 'image', value: presentation.background }
                : { type: 'color', value: presentation.theme.background }
            }
          />
        </div>
      </div>
    </div>
  )
}
