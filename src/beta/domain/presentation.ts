import type { Medium, Presentation, Template, Theme } from '../contracts'

export function createPresentation(cardId: string, medium: Medium, theme: Theme): Presentation {
  return {
    id: `pr-${cardId}-${medium}`,
    cardId,
    medium,
    theme,
    sourceTemplate: null,
  }
}

/** テンプレートの見た目をコピーする。値には触れない */
export function applyTemplate(presentation: Presentation, template: Template): Presentation {
  return {
    ...presentation,
    theme: { ...template.theme },
    designId: template.designId,
    background: template.background,
    sourceTemplate: { templateId: template.id, version: template.version },
  }
}
