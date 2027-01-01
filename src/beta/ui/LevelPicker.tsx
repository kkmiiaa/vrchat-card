'use client'

/**
 * いまの段の下（すべて→界隈、界隈→テンプレート）を選ぶ部品。
 * 多い順にいくつか出して、残りは名前で探せる画面で選ぶので、数が増えても大きさは変わらない。
 */
import { useState } from 'react'
import { Dialog } from './parts'

export type LevelChoice = {
  id: string
  label: string
  /** この下にある公開カードの枚数。多い順に並べる */
  cards: number
  sampleImage?: string
}

const SHOWN = 5

export default function LevelPicker({ title, choices, onPick }: {
  title: string
  choices: LevelChoice[]
  onPick: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [word, setWord] = useState('')
  const sorted = [...choices].sort((a, b) => b.cards - a.cards)
  const found = sorted.filter(c => c.label.toLowerCase().includes(word.trim().toLowerCase()))
  const close = () => { setOpen(false); setWord('') }

  return (
    <div role="group" aria-label={title}>
      <span className="vc-label">{title}</span>
      <div className="vc-chips">
      {sorted.slice(0, SHOWN).map(c => (
        <button key={c.id} type="button" className="vc-chip" onClick={() => onPick(c.id)}>
          {c.label} <small>{c.cards}</small>
        </button>
      ))}
      {sorted.length > SHOWN && (
        <button type="button" className="vc-chip" aria-haspopup="dialog" onClick={() => setOpen(true)}>もっと見る（{sorted.length}）</button>
      )}
      </div>

      <Dialog open={open} onClose={close} title={title}>
        <input className="vc-input" type="search" aria-label="名前" placeholder="名前でさがす" value={word}
          onChange={e => setWord(e.target.value)} />
        <div className="vc-pick-scroll">
          <div className="vc-picks vc-picks-sm">
            {found.map(c => (
              <button key={c.id} type="button" className="vc-pick" onClick={() => { onPick(c.id); close() }}>
                {c.sampleImage && <img src={c.sampleImage} alt="" />}
                <b>{c.label}</b>
                <span className="vc-hint">カード{c.cards}枚</span>
              </button>
            ))}
          </div>
        </div>
        {found.length === 0 && <p className="vc-hint">その名前のものはありません。</p>}
        <button type="button" className="vc-btn vc-btn-ghost" onClick={close}>閉じる</button>
      </Dialog>
    </div>
  )
}
