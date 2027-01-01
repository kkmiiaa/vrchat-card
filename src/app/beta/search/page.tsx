'use client'

import { useSearchParams } from 'next/navigation'
import { useBeta } from '@/beta/store/store'
import SearchPanel from '@/beta/ui/SearchPanel'

export default function SearchPage() {
  const { catalog } = useBeta()
  const slug = useSearchParams().get('community')
  const initial = catalog.communities.find(c => c.slug === slug)?.id ?? null
  return (
    <div className="vc-stack">
      <h1 className="vc-h1">人をさがす</h1>
      <p className="vc-lead">名前や言葉で探せます。界隈やテンプレートでしぼれます。</p>
      <SearchPanel key={slug ?? ''} initialCommunityId={initial} />
    </div>
  )
}
