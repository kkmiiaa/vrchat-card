'use client'

/** テンプレートを選ぶ画面。並べずに開いて選ぶので、数が増えても呼び出し側の大きさは変わらない */
import { useState } from 'react'
import { Dialog } from './parts'

export type TemplateChoice = {
  id: string
  label: string
  description: string
  sampleImage?: string
  /** このテンプレートの公開カードの枚数。多い順に並べる */
  cards: number
  /** 選ぶと増える項目の数 */
  added: number
}

export default function TemplatePicker({ choices, value, onChange }: {
  choices: TemplateChoice[]
  value: string | null
  onChange: (id: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [word, setWord] = useState('')
  const selected = choices.find(c => c.id === value)
  const needle = word.trim().toLowerCase()
  const shown = choices
    .filter(c => `${c.label}\n${c.description}`.toLowerCase().includes(needle))
    .sort((a, b) => b.cards - a.cards)
  const close = () => { setOpen(false); setWord('') }

  return (
    <div className="vc-addon" role="group" aria-label="テンプレート">
      <span className="vc-label">テンプレートでもしぼる <small>任意</small></span>
      <div className="vc-chips">
        {selected && (
          <button type="button" className="vc-chip" aria-pressed="true" aria-label={`${selected.label} を外す`} onClick={() => onChange(null)}>
            {selected.label} ✕
          </button>
        )}
        <button type="button" className="vc-chip" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          {selected ? '変える' : '＋ テンプレートを指定'}
        </button>
      </div>

      <Dialog open={open} onClose={close} title="テンプレートを選ぶ">
        <input className="vc-input" type="search" aria-label="テンプレート名" placeholder="テンプレート名でさがす" value={word}
          onChange={e => setWord(e.target.value)} />
        <div className="vc-pick-scroll">
          <div className="vc-picks vc-picks-sm">
            {shown.map(c => (
              <button key={c.id} type="button" className="vc-pick" aria-pressed={c.id === value}
                onClick={() => { onChange(c.id); close() }}>
                {c.sampleImage && <img src={c.sampleImage} alt="" />}
                <b>{c.label}</b>
                <span className="vc-hint">カード{c.cards}枚・項目+{c.added}</span>
              </button>
            ))}
          </div>
        </div>
        {shown.length === 0 && <p className="vc-hint">その名前のテンプレートはありません。</p>}
        <button type="button" className="vc-btn vc-btn-ghost" onClick={close}>閉じる</button>
      </Dialog>
    </div>
  )
}
