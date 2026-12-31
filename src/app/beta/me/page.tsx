'use client'

/** 自分のプロフィールページへ移る（現行の `/u/me` の役割）。 */
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { MOCK_ACCOUNT_ID } from '@/beta/data/seed'
import { useBeta } from '@/beta/store/store'

export default function MyPage() {
  const router = useRouter()
  const slug = useBeta().profiles.find(p => p.accountId === MOCK_ACCOUNT_ID)!.slug
  useEffect(() => router.replace(`/beta/u/${slug}`), [router, slug])
  return null
}
