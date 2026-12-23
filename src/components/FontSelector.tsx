'use client'

import type { Translation } from '@/utils/translations'

import { useEffect, useRef, useState } from 'react'

import {
  RoundedMplus,
  Kosugi,
  ZenMaru,
  Uzura,
  Kawaii,
  MaruMinya,
} from '@/app/fonts'

export type FontKey =
  | 'rounded'
  | 'kosugi'
  | 'zenmaru'
  | 'uzura'
  | 'kawaii'
  | 'maruminya'

const onDemandFonts = new Set<FontKey>(['uzura', 'kawaii', 'maruminya'])

export default function FontSelector({
  fontKey,
  setFontKey,
  t,
}: {
  fontKey: FontKey
  setFontKey: (val: FontKey) => void
  t: Translation
}) {
  const fontOptions: { key: FontKey; label: string; fontFamily: string }[] = [
    { key: 'rounded',   label: 'Rounded M+',      fontFamily: RoundedMplus.style.fontFamily },
    { key: 'kosugi',    label: 'Kosugi Maru',      fontFamily: Kosugi.style.fontFamily },
    { key: 'zenmaru',   label: 'Zen Maru Gothic',  fontFamily: ZenMaru.style.fontFamily },
    { key: 'uzura',     label: t.uzuraFont,         fontFamily: Uzura.style.fontFamily },
    { key: 'kawaii',    label: t.kawaiiFont,        fontFamily: Kawaii.style.fontFamily },
    { key: 'maruminya', label: t.maruminyaFont,     fontFamily: MaruMinya.style.fontFamily },
  ]

  const requestId = useRef(0)
  const [loadingKey, setLoadingKey] = useState<FontKey | null>(null)
  const [failedKey, setFailedKey] = useState<FontKey | null>(null)

  useEffect(() => () => { requestId.current += 1 }, [])

  const selectFont = async (opt: typeof fontOptions[number]) => {
    const id = ++requestId.current
    setFailedKey(null)

    if (!onDemandFonts.has(opt.key) || opt.key === fontKey) {
      setLoadingKey(null)
      setFontKey(opt.key)
      return
    }

    setLoadingKey(opt.key)
    try {
      // Load the actual local font before Fabric measures or draws text.
      // Do not request it just to display an unselected font button.
      const family = opt.fontFamily.split(',')[0].trim()
      const faces = await document.fonts.load(`16px ${family}`, 'あA')
      if (!faces.length) throw new Error('Font not available')
      if (requestId.current === id) setFontKey(opt.key)
    } catch {
      if (requestId.current === id) setFailedKey(opt.key)
    } finally {
      if (requestId.current === id) setLoadingKey(null)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{t.fontSettings}</p>
      <div className="grid grid-cols-2 gap-1.5">
        {fontOptions.map((opt) => (
          <button
            key={opt.key}
            onClick={() => void selectFont(opt)}
            aria-pressed={fontKey === opt.key}
            aria-busy={loadingKey === opt.key}
            type="button"
            className={`px-3 py-2 rounded-lg border text-sm transition-colors text-left truncate
              ${fontKey === opt.key
                ? 'border-gray-900 bg-gray-900 text-white'
                : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400'}
            `}
            style={{ fontFamily: !onDemandFonts.has(opt.key) || fontKey === opt.key ? opt.fontFamily : undefined }}
          >
            {opt.label}{loadingKey === opt.key ? ' …' : ''}
          </button>
        ))}
      </div>
      {failedKey && (
        <p role="alert" className="text-xs text-red-600">
          {fontOptions.find((opt) => opt.key === failedKey)?.label}: 読み込みに失敗しました / Could not load font.
        </p>
      )}
    </div>
  )
}
