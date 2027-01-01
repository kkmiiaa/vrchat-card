import type { Medium, Presentation, Theme } from '../contracts'

export function createPresentation(cardId: string, medium: Medium, theme: Theme): Presentation {
  return {
    id: `pr-${cardId}-${medium}`,
    cardId,
    medium,
    theme,
  }
}
