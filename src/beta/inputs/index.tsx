'use client'

/**
 * Input Component レジストリ。型に対応し、Field の意味には依存しない。
 */
import { useState } from 'react'
import type { CanonicalValue, DataTypeKey, Field } from '../contracts'
import { resizeToDataUrl } from './resizeToDataUrl'

export type InputProps = {
  id: string
  field: Field
  value: CanonicalValue | null
  onChange: (value: CanonicalValue | null) => void
}

export type InputDef = {
  id: string
  label: string
  accepts: DataTypeKey[]
  Component: (props: InputProps) => React.ReactNode
}

const asText = (v: CanonicalValue | null) => (typeof v === 'string' ? v : '')
const asList = (v: CanonicalValue | null) => (Array.isArray(v) ? v : [])

function TextInput({ id, field, value, onChange }: InputProps) {
  return (
    <input id={id} className="vc-input" value={asText(value)} maxLength={field.constraints?.maxLength}
      onChange={e => onChange(e.target.value || null)} />
  )
}

function TextareaInput({ id, field, value, onChange }: InputProps) {
  const max = field.constraints?.maxLength
  return (
    <>
      <textarea id={id} className="vc-input" rows={4} value={asText(value)} maxLength={max}
        onChange={e => onChange(e.target.value || null)} />
      {max && <span className="vc-hint">{asText(value).length} / {max}</span>}
    </>
  )
}

/** 入力途中の文字列は手元に持ち、保存値として正しいときだけ確定する */
function ValidatedText({ id, value, onChange, prefix, placeholder, validate, error, type }: InputProps & {
  prefix?: string
  placeholder: string
  type: string
  validate: (text: string) => string | null
  error: string
}) {
  const [draft, setDraft] = useState(asText(value))
  const invalid = draft !== '' && validate(draft) === null
  return (
    <>
      <div className="vc-affix">
        {prefix && <span aria-hidden>{prefix}</span>}
        <input id={id} className="vc-input" type={type} value={draft} placeholder={placeholder} autoCapitalize="none"
          aria-invalid={invalid}
          onChange={e => {
            setDraft(e.target.value)
            onChange(validate(e.target.value))
          }} />
      </div>
      {invalid && <span className="vc-error">{error}</span>}
    </>
  )
}

const UrlInput = (props: InputProps) => (
  <ValidatedText {...props} type="url" placeholder="https://"
    validate={t => (/^https?:\/\/[^\s]+\.[^\s]+$/i.test(t.trim()) ? t.trim() : null)}
    error="https:// から始まるURLを入力してください" />
)

const HandleInput = (props: InputProps) => (
  <ValidatedText {...props} type="text" prefix="@" placeholder="your_id"
    validate={t => t.replace(/^@/, '').trim() || null}
    error="IDを入力してください" />
)

function ChoiceInput({ field, value, onChange }: InputProps) {
  return (
    <div className="vc-chips" role="group" aria-label={field.label}>
      {(field.options ?? []).map(o => (
        <button key={o.id} type="button" className="vc-chip" aria-pressed={value === o.id}
          onClick={() => onChange(value === o.id ? null : o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

function ChipsInput({ field, value, onChange }: InputProps) {
  const selected = asList(value)
  return (
    <div className="vc-chips" role="group" aria-label={field.label}>
      {(field.options ?? []).map(o => {
        const on = selected.includes(o.id)
        return (
          <button key={o.id} type="button" className="vc-chip" aria-pressed={on}
            onClick={() => {
              const next = on ? selected.filter(v => v !== o.id) : [...selected, o.id]
              onChange(next.length ? next : null)
            }}>
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

function TagsInput({ id, field, value, onChange }: InputProps) {
  const tags = asList(value)
  const [draft, setDraft] = useState('')
  const full = tags.length >= (field.constraints?.maxItems ?? 20)
  const add = () => {
    const tag = draft.trim()
    if (tag && !tags.includes(tag) && !full) onChange([...tags, tag])
    setDraft('')
  }
  return (
    <>
      {tags.length > 0 && (
        <div className="vc-chips">
          {tags.map(tag => (
            <button key={tag} type="button" className="vc-chip" aria-label={`${tag} を削除`}
              onClick={() => {
                const next = tags.filter(t => t !== tag)
                onChange(next.length ? next : null)
              }}>
              {tag} ✕
            </button>
          ))}
        </div>
      )}
      <div className="vc-row">
        <input id={id} className="vc-input" value={draft} disabled={full} maxLength={field.constraints?.maxLength}
          placeholder={full ? '上限に達しました' : '入力してEnter'}
          onChange={e => setDraft(e.target.value)}
          onBlur={add}
          onKeyDown={e => {
            // 日本語変換の確定 Enter では追加しない
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault()
              add()
            }
          }} />
        <button type="button" className="vc-btn" onClick={add} disabled={full}>追加</button>
      </div>
    </>
  )
}

/** 初期値は回答にしない。操作して初めて値になる */
function SliderInput({ id, field, value, onChange }: InputProps) {
  const { min = 0, max = 100, step = 1 } = field.constraints ?? {}
  const answered = typeof value === 'number'
  return (
    <div className="vc-row">
      <input id={id} type="range" className="vc-range" min={min} max={max} step={step}
        value={answered ? value : min} data-empty={!answered}
        aria-valuetext={answered ? `${value}${field.unit ?? ''}` : '未回答'}
        onChange={e => onChange(Number(e.target.value))}
        onPointerUp={e => onChange(Number(e.currentTarget.value))} />
      <output className="vc-output">{answered ? `${value}${field.unit ?? ''}` : '未回答'}</output>
    </div>
  )
}

function YesNoInput({ field, value, onChange }: InputProps) {
  return (
    <div className="vc-chips" role="group" aria-label={field.label}>
      {([[true, 'はい'], [false, 'いいえ']] as const).map(([v, label]) => (
        <button key={label} type="button" className="vc-chip" aria-pressed={value === v}
          onClick={() => onChange(value === v ? null : v)}>
          {label}
        </button>
      ))}
    </div>
  )
}

function ImageInput({ id, value, onChange }: InputProps) {
  const [error, setError] = useState<string | null>(null)
  return (
    <>
      <div className="vc-row">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {typeof value === 'string' && <img className="vc-thumb" src={value} alt="現在のアイコン" />}
        <label className="vc-btn" htmlFor={id}>{value ? '画像を変更' : '画像を選ぶ'}</label>
        {value && <button type="button" className="vc-btn vc-btn-ghost" onClick={() => onChange(null)}>削除</button>}
        <input id={id} type="file" accept="image/png,image/jpeg,image/webp" className="vc-sr"
          onChange={async e => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            try {
              onChange(await resizeToDataUrl(file, 320))
              setError(null)
            } catch {
              setError('画像を読み込めませんでした')
            }
          }} />
      </div>
      {error && <span className="vc-error">{error}</span>}
    </>
  )
}

/** 選択肢が多い単一選択（時刻など） */
function SelectInput({ id, field, value, onChange }: InputProps) {
  return (
    <select id={id} className="vc-input" value={asText(value)} onChange={e => onChange(e.target.value || null)}>
      <option value="">未選択</option>
      {field.options?.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
  )
}

export const INPUTS: InputDef[] = [
  { id: 'text', label: '1行テキスト', accepts: ['shortText'], Component: TextInput },
  { id: 'textarea', label: '複数行テキスト', accepts: ['longText', 'shortText'], Component: TextareaInput },
  { id: 'url', label: 'URL', accepts: ['url'], Component: UrlInput },
  { id: 'handle', label: 'アカウントID', accepts: ['handle'], Component: HandleInput },
  { id: 'choice', label: '1つ選択', accepts: ['singleChoice'], Component: ChoiceInput },
  { id: 'chips', label: '複数選択', accepts: ['multiChoice'], Component: ChipsInput },
  { id: 'tags', label: '自由タグ', accepts: ['tags'], Component: TagsInput },
  { id: 'slider', label: 'スライダー', accepts: ['number'], Component: SliderInput },
  { id: 'yesno', label: 'はい／いいえ', accepts: ['boolean'], Component: YesNoInput },
  { id: 'image', label: '画像', accepts: ['image'], Component: ImageInput },
  { id: 'select', label: 'プルダウン', accepts: ['singleChoice'], Component: SelectInput },
]

export function inputFor(field: Field): InputDef {
  const fits = (i: InputDef) => i.accepts.includes(field.dataType)
  return INPUTS.find(i => i.id === field.defaultInput && fits(i)) ?? INPUTS.find(fits)!
}
