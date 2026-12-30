/* eslint-disable @next/next/no-img-element */
import Link from 'next/link'

// scripts/generate-beta-wall.mjs で書き出した運営の見本。利用者のカードは並べない
const SAMPLES = Array.from({ length: 8 }, (_, i) => `/beta-wall/card-${i + 1}.jpg`)
const ROWS = 8
const PER_ROW = 10 // 幅の広い画面でも端が切れない枚数

export default function BetaTopPage() {
  return (
    <>
      <section className="vc-wall">
        <div className="vc-wall-cards" aria-hidden>
          {Array.from({ length: ROWS }, (_, row) => (
            <div key={row}>
              {Array.from({ length: PER_ROW }, (_, i) => (
                <img key={i} src={SAMPLES[(row * 3 + i) % SAMPLES.length]} alt="" width={600} height={338} />
              ))}
            </div>
          ))}
        </div>
        <div className="vc-wall-panel">
          <h1>vaacard</h1>
          <p><span>プロフィールカードを作って、</span><span>画像やURLで共有できます。</span></p>
          <Link href="/beta/create" className="vc-btn vc-btn-primary lp-btn-shine">カードを作る</Link>
        </div>
      </section>

      <footer className="vc-foot">
        <Link href="/card/vrchat">VRChatの自己紹介カードメーカー（ログイン不要）</Link>
        <Link href="/terms">利用規約</Link>
        <Link href="/privacy">プライバシーポリシー</Link>
        <Link href="/beta/templates">テンプレート</Link>
      </footer>
    </>
  )
}
