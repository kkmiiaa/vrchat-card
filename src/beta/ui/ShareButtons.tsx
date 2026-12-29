'use client'

import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Dialog } from './parts'

export default function ShareButtons({ handle, query = '' }: { handle: string; query?: string }) {
  const [copied, setCopied] = useState(false)
  const [qr, setQr] = useState(false)
  const url = `${window.location.origin}/beta/p/${handle}${query}`

  const share = async () => {
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ url })
        return
      }
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // 共有シートを閉じた場合とクリップボード不可の場合は、QR の下の URL を使ってもらう
      setQr(true)
    }
  }

  return (
    <>
      <button type="button" className="vc-btn vc-btn-primary" onClick={share}>{copied ? 'コピーしました' : 'URLを共有'}</button>
      <button type="button" className="vc-btn" onClick={() => setQr(true)}>QRコード</button>
      <Dialog open={qr} onClose={() => setQr(false)} title="QRコードで共有">
        <div style={{ display: 'flex', justifyContent: 'center' }}><QRCodeSVG value={url} size={200} /></div>
        <p className="vc-hint" style={{ overflowWrap: 'anywhere' }}>{url}</p>
        <p className="vc-hint">試作版のため、自分で作ったプロフィールはこのブラウザでだけ開けます。</p>
        <button type="button" className="vc-btn" onClick={() => setQr(false)}>閉じる</button>
      </Dialog>
    </>
  )
}
