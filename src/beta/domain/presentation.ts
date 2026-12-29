import type { Catalog, Field, Medium, Presentation, PresentationBlock, Template, Theme } from '../contracts'

/** 画像カードの初期状態で表示する項目数 */
export const CARD_DEFAULT_VISIBLE = 5

export function createPresentation(profileId: string, medium: Medium, theme: Theme): Presentation {
  return {
    id: `pr-${profileId}-${medium}`,
    profileId,
    medium,
    theme,
    blocks: [],
    orientation: medium === 'card' ? 'landscape' : 'portrait',
    sourceTemplate: null,
  }
}

/** 名前・画像・ひとことはヘッダーが担当するのでブロックにしない */
export const isBlockField = (field: Field) => field.role === null

/**
 * 保存済みの並びに、まだ配置されていない項目を足して返す。
 * Web は末尾に表示し、画像カードは収まる数を超えたら非表示で足す。
 */
export function resolveBlocks(
  presentation: Pick<Presentation, 'medium' | 'blocks'>,
  catalog: Catalog,
  fieldIds: string[],
): PresentationBlock[] {
  const byId = new Map(catalog.fields.map(f => [f.id, f]))
  const present = new Set(fieldIds)
  const kept = presentation.blocks.filter(b => present.has(b.fieldId))
  const placed = new Set(presentation.blocks.map(b => b.fieldId))
  let visible = kept.filter(b => !b.hidden).length

  const added = catalog.fields
    .filter(f => present.has(f.id) && !placed.has(f.id) && isBlockField(f))
    .map<PresentationBlock>(f => {
      const hidden = presentation.medium === 'card' && visible >= CARD_DEFAULT_VISIBLE
      if (!hidden) visible += 1
      return { fieldId: f.id, rendererKey: byId.get(f.id)!.defaultRenderer, width: presentation.medium === 'card' ? 'half' : 'full', hidden }
    })

  return [...kept, ...added]
}

/** テンプレートの見た目をコピーする。値には触れない */
export function applyTemplate(presentation: Presentation, template: Template): Presentation {
  return {
    ...presentation,
    theme: { ...template.theme },
    blocks: template.blocks.map(b => ({ ...b })),
    orientation: template.orientation,
    sourceTemplate: { templateId: template.id, version: template.version },
  }
}
