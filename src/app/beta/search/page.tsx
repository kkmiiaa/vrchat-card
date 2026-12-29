'use client'

import { useSearchParams } from 'next/navigation'
import { useBeta } from '@/beta/store/store'
import SearchPanel from '@/beta/ui/SearchPanel'

export default function SearchPage() {
  const { catalog } = useBeta()
  const slug = useSearchParams().get('community')
  const initial = catalog.communities.filter(c => c.slug === slug).map(c => c.id)
  return (
    <div className="vc-stack">
      <h1 className="vc-h1">人をさがす</h1>
      <p className="vc-lead">界隈をまたいで、言語や活動時間などの項目で探せます。</p>
      <SearchPanel key={slug ?? ''} initialCommunityIds={initial} />
    </div>
  )
}
