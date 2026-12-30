'use client'

import type { Card } from '../../contracts'
import type { FormEntry } from '../../domain/form'

export const countFilled = (card: Card, entries: FormEntry[]) =>
  entries.filter(e => card.values[e.field.id]?.answer.state === 'answered').length

export default function Progress({ filled, total }: { filled: number; total: number }) {
  return (
    <div className="vc-progress">
      <span>入力 {filled} / {total}</span>
      <progress aria-label="入力の進み具合" value={filled} max={total || 1} />
    </div>
  )
}
