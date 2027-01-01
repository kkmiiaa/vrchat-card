'use client'

/** 試作版だけの操作。製品の画面には含めないので、試作の帯に置く。 */
import { useState } from 'react'
import { useBeta } from '../store/store'
import { Dialog } from './parts'

export default function ResetPrototype() {
  const { actions } = useBeta()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="vc-banner-btn" onClick={() => setOpen(true)}>初期状態に戻す</button>
      <Dialog open={open} onClose={() => setOpen(false)} title="試作データを戻しますか？">
        <p className="vc-lead">このブラウザで作成・変更した内容がすべて消えます。</p>
        <div className="vc-row">
          <button type="button" className="vc-btn vc-btn-danger" onClick={() => { actions.reset(); setOpen(false) }}>戻す</button>
          <button type="button" className="vc-btn" onClick={() => setOpen(false)}>やめる</button>
        </div>
      </Dialog>
    </>
  )
}
