'use client'

import Link from 'next/link'
import { toPublicProfile } from '@/beta/domain/search'
import { useBeta } from '@/beta/store/store'
import { CommunityTile, FaceDeck, ProfileResultCard } from '@/beta/ui/parts'

export default function BetaTopPage() {
  const { catalog, profiles } = useBeta()
  const published = profiles.map(toPublicProfile).filter(p => p !== null)
  return (
    <div className="vc-stack-lg">
      <section className="vc-hero">
        <div className="vc-bubbles" aria-hidden>
          <i className="lp-float-e" style={{ top: -30, right: -40, width: 256, height: 256, border: '2px solid #e0f2fe' }} />
          <i className="lp-float-b" style={{ top: 60, left: -90, width: 300, height: 300, border: '1px solid #cffafe' }} />
          <i className="lp-float-a" style={{ top: 30, right: '18%', width: 20, height: 20, background: 'rgba(186,230,253,.6)' }} />
          <i className="lp-float-d" style={{ top: 120, left: '10%', width: 12, height: 12, background: 'rgba(165,243,252,.7)' }} />
          <i className="lp-float-f" style={{ top: 420, right: '12%', width: 24, height: 24, background: 'rgba(207,250,254,.8)' }} />
          <i className="lp-drift" style={{ top: 96, right: '12%', color: '#bae6fd', fontSize: 30 }}>#</i>
          <i className="lp-float-e" style={{ top: 170, left: '8%', color: '#cffafe', fontSize: 48 }}>#</i>
        </div>
        <span className="vc-pill"><b>#</b>プロフィールカード</span>
        <h1>ひとつのプロフィールを、<br /><span className="lp-gradient-flow">何通りにも。</span></h1>
        <p className="vc-hero-lead">
          一度入力すれば、Webページにも画像カードにも。好きなものや活動時間で、気の合う人が見つかります。
        </p>
        <div className="vc-row" style={{ justifyContent: 'center' }}>
          <Link href="/beta/create" className="vc-btn vc-btn-primary lp-btn-shine">プロフィールを作る</Link>
          <Link href="/beta/search" className="vc-btn">人をさがす</Link>
        </div>
        <p className="vc-hint">テンプレート選びも画像づくりも、あとからで大丈夫。</p>
        <FaceDeck />
      </section>

      <section className="vc-stack">
        <div className="vc-row vc-between">
          <h2 className="vc-h1">界隈からはじめる</h2>
          <Link href="/beta/communities" className="vc-btn vc-btn-ghost">すべて見る</Link>
        </div>
        <div className="vc-grid">
          {catalog.communities.filter(c => c.lifecycle === 'active').map(c => (
            <CommunityTile key={c.id} community={c} count={published.filter(p => p.communityIds.includes(c.id)).length} />
          ))}
        </div>
      </section>

      <section className="vc-stack">
        <h2 className="vc-h1">新しいプロフィール</h2>
        <div className="vc-grid">
          {published.slice(-6).reverse().map(p => <ProfileResultCard key={p.id} profile={p} />)}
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
        <Link href="/beta/admin">運営者向け（試作）</Link>
      </footer>
    </div>
  )
}
