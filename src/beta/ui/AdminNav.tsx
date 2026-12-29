'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export default function AdminNav() {
  const pathname = usePathname()
  return (
    <div className="vc-stack" style={{ gap: 8 }}>
      <nav className="vc-chips" aria-label="運営メニュー">
        {[['/beta/admin', 'Fieldカタログ'], ['/beta/admin/communities', '界隈と推奨項目']].map(([href, label]) => (
          <Link key={href} href={href} className="vc-chip" style={{ display: 'inline-flex', alignItems: 'center' }} aria-current={pathname === href ? 'page' : undefined}>
            {pathname === href ? <b>{label}</b> : label}
          </Link>
        ))}
      </nav>
      <p className="vc-hint">運営者向けの試作です。認証・権限・監査ログは未実装で、変更はこのブラウザだけに反映されます。</p>
    </div>
  )
}
