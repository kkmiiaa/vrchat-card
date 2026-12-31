'use client'

import { useEffect, useState } from 'react'

export function useCopiedToast() {
  const [toast, setToast] = useState<string | null>(null)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const onCopied = (e: Event) => {
      setToast((e as CustomEvent<string>).detail)
      clearTimeout(timer)
      timer = setTimeout(() => setToast(null), 1800)
    }
    window.addEventListener('vaacard:copied', onCopied)
    return () => { window.removeEventListener('vaacard:copied', onCopied); clearTimeout(timer) }
  }, [])
  return toast
}
