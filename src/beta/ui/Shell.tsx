'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { HiOutlineHome, HiOutlinePlusCircle, HiOutlineSearch, HiOutlineUserCircle, HiOutlineUsers } from 'react-icons/hi'
import { MOCK_ACCOUNT_ID } from '../data/seed'
import { useBeta } from '../store/store'
import ResetPrototype from './ResetPrototype'

/** 「マイページ」は自分のプロフィールページを開く */
const nav = (mySlug: string) => [
  { href: '/beta', label: 'ホーム', Icon: HiOutlineHome },
  { href: '/beta/search', label: 'さがす', Icon: HiOutlineSearch },
  { href: '/beta/create', label: '作る', Icon: HiOutlinePlusCircle },
  { href: '/beta/communities', label: '界隈', Icon: HiOutlineUsers },
  { href: `/beta/u/${mySlug}`, label: 'マイページ', Icon: HiOutlineUserCircle },
]

export default function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { ready, storageError, profiles } = useBeta()
  const NAV = nav(profiles.find(p => p.accountId === MOCK_ACCOUNT_ID)!.slug)
  // 公開ページはプロフィールが主役、編集中は集中させる
  const bare = pathname.startsWith('/beta/p/')
  const editing = pathname.startsWith('/beta/edit/')
  const current = (href: string) =>
    (href === '/beta' ? pathname === href : pathname.startsWith(href)) ? 'page' as const : undefined

  return (
    <div className="vc-root">
      <div className="vc-banner">試作中の新UI・データはこのブラウザにだけ保存されます<ResetPrototype /></div>
      {!bare && (
        <header className="vc-top">
          <Link href="/beta" className="vc-logo">vaacard<small>BETA</small></Link>
          <nav className="vc-topnav" aria-label="メイン">
            {NAV.map(n => <Link key={n.href} href={n.href} aria-current={current(n.href)}>{n.label}</Link>)}
          </nav>
        </header>
      )}
      {storageError && <p role="alert" className="vc-banner">{storageError}</p>}
      <main className={bare ? undefined : 'vc-main'}>
        {ready ? children : <p className="vc-lead" style={{ padding: 24 }}>読み込み中…</p>}
      </main>
      {!bare && !editing && (
        <nav className="vc-tabbar" aria-label="メイン（モバイル）">
          {NAV.map(({ href, label, Icon }) => (
            <Link key={href} href={href} aria-current={current(href)}><Icon aria-hidden />{label}</Link>
          ))}
        </nav>
      )}
    </div>
  )
}
