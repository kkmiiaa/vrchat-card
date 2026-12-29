/**
 * 「おまかせ」カード。入力済みの項目と並びから、現行レンダラー用の定義を組み立てる。
 * 専用テンプレートがない界隈でもカードが作れる。
 */
import type { LayoutNode, BlockPoolEntry, TemplateDefinition } from '@/blocks/types'
import { CARD_LANDSCAPE_HEIGHT, CARD_LANDSCAPE_WIDTH, CARD_PORTRAIT_HEIGHT, CARD_PORTRAIT_WIDTH } from '@/lib/cardDimensions'
import type { Catalog, DataTypeKey, Field, PresentationBlock, Theme } from '../contracts'

const BLOCK_BY_TYPE: Record<DataTypeKey, string> = {
  shortText: 'text',
  longText: 'text',
  number: 'gauge',
  boolean: 'text',
  singleChoice: 'text',
  multiChoice: 'tagList',
  tags: 'tagList',
  url: 'text',
  handle: 'text',
  image: 'profileImage',
}

function poolBlock(field: Field, theme: Theme): BlockPoolEntry {
  return {
    componentKey: BLOCK_BY_TYPE[field.dataType],
    dataKey: field.id,
    label: field.label,
    blockConfig: {
      unit: field.unit,
      maxValue: field.constraints?.max,
      barColor: theme.accent,
      color: theme.accent,
      multiline: field.dataType === 'longText',
    },
  }
}

/** 背景画像の上では、どのテーマでも読めるように白い下地と濃い文字にする */
const ON_IMAGE = { text: '#1f2937', subText: '#6b7280', bg: 'rgba(255,255,255,0.85)' }

export function standardDesign(catalog: Catalog, blocks: PresentationBlock[], theme: Theme, onImage: boolean): {
  definition: TemplateDefinition
  slots: Record<string, string>
} {
  const byRole = (role: Field['role']) => catalog.fields.find(f => f.role === role)
  const avatar = byRole('avatar')
  const title = byRole('title')
  const summary = byRole('summary')
  const shown = blocks
    .filter(b => !b.hidden)
    .flatMap(b => {
      const field = catalog.fields.find(f => f.id === b.fieldId)
      return field ? [{ block: b, field }] : []
    })

  const blockPool: Record<string, BlockPoolEntry> = {}
  for (const { field } of shown) blockPool[field.id] = poolBlock(field, theme)
  if (avatar) blockPool[avatar.id] = { componentKey: 'profileImage', dataKey: avatar.id }
  if (title) blockPool[title.id] = { componentKey: 'text', dataKey: title.id, blockConfig: { noPadding: true } }
  if (summary) blockPool[summary.id] = { componentKey: 'text', dataKey: summary.id, blockConfig: { noPadding: true } }

  const grid: LayoutNode = {
    type: 'grid',
    columns: 2,
    gap: 12,
    children: shown.map(({ block, field }) => ({
      type: 'ref',
      blockId: field.id,
      surface: 'glass',
      colSpan: block.width === 'full' ? 2 : 1,
      contentFontScale: 0.9,
    })),
  }
  const heading: LayoutNode[] = [
    ...(title ? [{ type: 'ref' as const, blockId: title.id, contentFontScale: 1.8 }] : []),
    ...(summary ? [{ type: 'ref' as const, blockId: summary.id }] : []),
  ]
  const image: LayoutNode[] = avatar ? [{ type: 'ref', blockId: avatar.id }] : []

  return {
    slots: Object.fromEntries(Object.keys(blockPool).map(id => [id, id])),
    definition: {
      id: 'standard',
      label: 'おまかせ',
      theme: { accent: theme.accent, ...(onImage ? ON_IMAGE : { text: theme.text, subText: theme.subText, bg: theme.surface }) },
      overlayKey: onImage ? 'overlay' : undefined,
      fontFamily: 'sans-serif',
      borderRadius: 20,
      blockPool,
      card: {
        cardWidth: CARD_LANDSCAPE_WIDTH,
        cardHeight: CARD_LANDSCAPE_HEIGHT,
        grid: { cellSize: 10, gap: 4 },
        // スマホの幅に縮めても読める大きさにする
        defaultLabelFontScale: 1.3,
        defaultContentFontScale: 1.3,
        layout: {
          type: 'row',
          flex: 1,
          gap: 5,
          children: [
            { type: 'col', minW: 22, gap: 3, children: [...image, ...heading] },
            { type: 'col', flex: 1, children: [grid] },
          ],
        },
      },
      web: {
        cardWidth: CARD_PORTRAIT_WIDTH,
        cardHeight: CARD_PORTRAIT_HEIGHT,
        grid: { cellSize: 10, gap: 4 },
        defaultLabelFontScale: 1.3,
        defaultContentFontScale: 1.3,
        layout: {
          type: 'col',
          flex: 1,
          gap: 4,
          children: [
            {
              type: 'row',
              gap: 4,
              alignItems: 'center',
              children: [{ type: 'col', minW: 18, children: image }, { type: 'col', flex: 1, gap: 2, children: heading }],
            },
            grid,
          ],
        },
      },
    },
  }
}
