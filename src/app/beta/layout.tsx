import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BetaStoreProvider } from '@/beta/store/store'
import Shell from '@/beta/ui/Shell'
import '@/beta/ui/beta.css'

export const metadata: Metadata = {
  title: { default: '新UI（開発中）', template: '%s | vaacard beta' },
  robots: { index: false, follow: false },
}

export default function BetaLayout({ children }: { children: React.ReactNode }) {
  // モックの画面（認証なしの運営画面を含む）を本番に出さない
  if (process.env.VERCEL_ENV === 'production' && process.env.NEXT_PUBLIC_ENABLE_BETA_UI !== '1') notFound()
  return (
    <BetaStoreProvider>
      <Shell>{children}</Shell>
    </BetaStoreProvider>
  )
}
