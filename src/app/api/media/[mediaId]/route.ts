import { createAdminClient, createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const mime = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' } as const
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
}

function unavailable(status = 404) {
  return new Response(null, { status, headers })
}

// Inactive until the reviewed registry and private bucket are provisioned.
// Never use a privileged client to decide whether the requester has access.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ mediaId: string }> },
) {
  const { mediaId } = await params
  if (!uuid.test(mediaId)) return unavailable()
  const id = mediaId.toLowerCase()

  try {
    const client = await createClient()
    const { data, error } = await client.from('card_media')
      .select('id,extension').eq('id', id).maybeSingle()
    if (error || !data || data.id !== id ||
      !Object.prototype.hasOwnProperty.call(mime, data.extension)) {
      return unavailable()
    }
    const extension = data.extension as keyof typeof mime
    const result = await createAdminClient().storage.from('card-media')
      .download(`${id}.${extension}`)
    if (result.error || !result.data) return unavailable()

    return new Response(result.data, {
      headers: { ...headers, 'Content-Type': mime[extension] },
    })
  } catch {
    return unavailable(503)
  }
}
