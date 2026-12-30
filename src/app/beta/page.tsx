'use client'

/* eslint-disable @next/next/no-img-element */
import Link from 'next/link'
import { useBeta, publicCard } from '@/beta/store/store'
import { CommunityTile } from '@/beta/ui/parts'

// scripts/generate-beta-wall.mjs で書き出した運営の見本。利用者のカードは並べない
const SAMPLES = Array.from({ length: 8 }, (_, i) => `/beta-wall/card-${i + 1}.jpg`)
const ROWS = 8
const LOOPS = 3 // 1巡ぶん流れても、幅の広い画面の端が空かない回数（CSS の移動量と揃える）

export default function BetaTopPage() {
  const data = useBeta()
  const { catalog, cards } = data
  const published = cards.map(c => publicCard(data, c)).filter(p => p !== null)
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
          <nav className="vc-wall-communities" aria-label="界隈">
            {catalog.communities.filter(c => c.lifecycle === 'active').map(c => (
              <Link key={c.id} href={`/beta/communities/${c.slug}`} className="vc-tag"><span aria-hidden>{c.emoji}</span> {c.label}</Link>
            ))}
          </nav>
        </div>
      </section>

      <div className="vc-wall-below vc-stack-lg">
        <section className="vc-stack">
          <h2 className="vc-h1">いろいろな界隈で使えます</h2>
          <p className="vc-lead">界隈ごとに、聞かれる項目が変わります。カードは界隈ごとに分けて持てます。</p>
          <div className="vc-grid">
            {catalog.communities.filter(c => c.lifecycle === 'active').map(c => (
              <CommunityTile key={c.id} community={c} count={published.filter(p => p.listed && p.communityId === c.id).length} />
            ))}
          </div>
          <div className="vc-row" style={{ justifyContent: 'center' }}>
            <Link href="/beta/communities" className="vc-btn vc-btn-ghost">すべての界隈を見る</Link>
          </div>
        </section>

        <section className="vc-panel vc-stack">
          <h2 className="vc-h2">VRChatの自己紹介カードをすぐ作りたい方へ</h2>
          <p className="vc-lead">ログイン不要の画像メーカーは、これまでどおり使えます。</p>
          <div><Link href="/card/vrchat" className="vc-btn">VRChat自己紹介カードメーカーへ</Link></div>
        </section>

        <footer className="vc-foot">
          <Link href="/terms">利用規約</Link>
          <Link href="/privacy">プライバシーポリシー</Link>
          <Link href="/beta/templates">テンプレート</Link>
        </footer>
      </div>
    </>
  )
}
