/** 背景専用レイヤーの描画と旧 backgroundKey の無視を検証する。 */
import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import React from 'react'
import GenericCardRenderer from '../GenericCardRenderer'
import { CARD_BG_FALLBACK } from '@/utils/backgroundUtils'
import type { TemplateDefinition, BackgroundValue } from '@/blocks/types'

const BASE_DEFINITION: TemplateDefinition = {
  id: 'test',
  label: 'test',
  theme: { accent: '#00AADB', text: '#1f2937', subText: '#9ca3af', bg: '#fff' },
  fontFamily: 'sans-serif',
  borderRadius: 0,
  backgroundKey: 'background',
  card: {
    cardWidth: 900,
    cardHeight: 500,
    grid: { cellSize: 10, gap: 4 },
    layout: { type: 'col', children: [] },
  },
  web: {
    cardWidth: 630,
    autoHeight: true,
    grid: { cellSize: 10, gap: 4 },
    layout: { type: 'col', children: [] },
  },
}

const RED_BG: BackgroundValue = { type: 'color', value: '#ff0000' }
const BLUE_BG: BackgroundValue = { type: 'color', value: '#0000ff' }

describe.each(['card', 'web'] as const)('GenericCardRenderer (%s) — background prop のみ有効', (orientation) => {
  it('background prop を渡した場合、その色がカードに適用される', () => {
    const { container } = render(
      <GenericCardRenderer
        definition={BASE_DEFINITION}
        orientation={orientation}
        values={{}}
        background={RED_BG}
      />
    )
    const card = container.firstElementChild?.firstElementChild as HTMLElement
    expect(card).toBeDefined()
    expect(card.style.backgroundColor).toMatch(/^(#ff0000|rgb\(255,\s*0,\s*0\))$/)
  })

  it('background prop がなければフォールバック背景', () => {
    const { container } = render(
      <GenericCardRenderer
        definition={BASE_DEFINITION}
        orientation={orientation}
        values={{}}
      />
    )
    const card = container.firstElementChild?.firstElementChild as HTMLElement
    const expected = document.createElement('div')
    expected.style.background = CARD_BG_FALLBACK
    expect(card).toBeDefined()
    expect(card.style.background).toBe(expected.style.background)
  })

  it('values に backgroundKey のデータが入っていても無視する', () => {
    const { container } = render(
      <GenericCardRenderer
        definition={BASE_DEFINITION}
        orientation={orientation}
        // backgroundKey = 'background' のデータを values に渡す
        values={{ background: BLUE_BG }}
      />
    )
    const card = container.firstElementChild?.firstElementChild as HTMLElement
    const expected = document.createElement('div')
    expected.style.background = CARD_BG_FALLBACK
    expect(card).toBeDefined()
    expect(card.style.background).toBe(expected.style.background)
  })

  it('background prop が values の backgroundKey より優先される', () => {
    const { container } = render(
      <GenericCardRenderer
        definition={BASE_DEFINITION}
        orientation={orientation}
        values={{ background: BLUE_BG }}
        background={RED_BG}
      />
    )
    const card = container.firstElementChild?.firstElementChild as HTMLElement
    expect(card).toBeDefined()
    expect(card.style.backgroundColor).toMatch(/^(#ff0000|rgb\(255,\s*0,\s*0\))$/)
    expect(card.style.backgroundColor).not.toMatch(/^(#0000ff|rgb\(0,\s*0,\s*255\))$/)
  })
})
