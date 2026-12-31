'use client'

import { useRef, useState } from 'react'
import { QRCodeCanvas } from 'qrcode.react'
import { Dialog } from './parts'

/** path は共有する画面、name は QR 画像のファイル名に使う */
export default function ShareButtons({ path, name, subtle = false }: { path: string; name: string; subtle?: boolean }) {
  const [copied, setCopied] = useState(false)
  const [qr, setQr] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const saveQr = () => {
    const link = document.createElement('a')
    link.download = `vaacard-qr-${name}.png`
    link.href = canvas.current!.toDataURL('image/png')
    link.click()
  }
  const url = `${window.location.origin}${path}`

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
      <button type="button" className={subtle ? 'vc-btn vc-btn-sm' : 'vc-btn vc-btn-primary'} onClick={share}>{copied ? 'コピーしました' : 'URLを共有'}</button>
      <button type="button" className={subtle ? 'vc-btn vc-btn-sm' : 'vc-btn'} onClick={() => setQr(true)}>QRコード</button>
      <Dialog open={qr} onClose={() => setQr(false)} title="QRコードで共有">
        <div style={{ display: 'flex', justifyContent: 'center' }}>{/* 保存する画像は大きめに描き、画面では縮めて出す */}
          <QRCodeCanvas ref={canvas} value={url} size={640} marginSize={4} style={{ width: 220, height: 220 }} /></div>
        <p className="vc-hint" style={{ overflowWrap: 'anywhere' }}>{url}</p>
        <p className="vc-hint">試作版のため、自分で作ったプロフィールはこのブラウザでだけ開けます。</p>
        <button type="button" className="vc-btn vc-btn-primary" onClick={saveQr}>QRコードを画像で保存</button>
        <button type="button" className="vc-btn" onClick={() => setQr(false)}>閉じる</button>
      </Dialog>
    </>
  )
}
