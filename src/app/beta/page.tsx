/* eslint-disable @next/next/no-img-element */
import Link from 'next/link'

// scripts/generate-beta-wall.mjs で書き出した運営の見本。利用者のカードは並べない
const SAMPLES = Array.from({ length: 8 }, (_, i) => `/beta-wall/card-${i + 1}.jpg`)
const ROWS = 8
const LOOPS = 3 // 1巡ぶん流れても、幅の広い画面の端が空かない回数（CSS の移動量と揃える）

export default function BetaTopPage() {
  return (
    <>
      <section className="vc-wall">
        <div className="vc-wall-cards" aria-hidden>
          {Array.from({ length: ROWS }, (_, row) => (
            <div key={row}>
              {Array.from({ length: SAMPLES.length * LOOPS }, (_, i) => (
                <img key={i} src={SAMPLES[(row * 3 + i) % SAMPLES.length]} alt="" width={600} height={338} />
              ))}
            </div>
          ))}
        </div>
        <div className="vc-wall-panel">
          <h1>vaacard</h1>
          <p><span>プロフィールカードを作って、</span><span>画像やURLで共有できます。</span></p>
          <div className="vc-wall-actions">
            <Link href="/beta/create" className="vc-btn vc-btn-primary lp-btn-shine">カードを作る</Link>
            <Link href="/beta/search" className="vc-btn">人をさがす</Link>
          </div>
          <Link href="/card/vrchat" className="vc-wall-maker"><span>VRChat自己紹介カードメーカー</span><span>（ログイン不要）</span></Link>
        </div>
      </section>

      <footer className="vc-foot">
        <Link href="/terms">利用規約</Link>
        <Link href="/privacy">プライバシーポリシー</Link>
        <Link href="/beta/templates">テンプレート</Link>
      </footer>
    </>
  )
}
