import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from './route'

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  createAdminClient: vi.fn(),
  maybeSingle: vi.fn(),
  download: vi.fn(),
  bucket: vi.fn(),
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: mocks.createClient,
  createAdminClient: mocks.createAdminClient,
}))
const id = '10000000-0000-4000-8000-000000000002'
function get(mediaId = id) {
  return GET(new Request('https://example.test/api/media/' + mediaId), {
    params: Promise.resolve({ mediaId }),
  })
}
beforeEach(() => {
  vi.clearAllMocks()
  mocks.createClient.mockResolvedValue({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.maybeSingle }) }) }),
  })
  mocks.maybeSingle.mockResolvedValue({ data: { id, extension: 'jpg' }, error: null })
  mocks.bucket.mockReturnValue({ download: mocks.download })
  mocks.createAdminClient.mockReturnValue({ storage: { from: mocks.bucket } })
  mocks.download.mockResolvedValue({ data: new Blob(['image']), error: null })
})
describe('private media delivery', () => {
  it('rejects malformed asset IDs before querying', async () => {
    expect((await get('../secret')).status).toBe(404)
    expect(mocks.createClient).not.toHaveBeenCalled()
  })
  it.each([
    { data: null, error: null },
    { data: null, error: { message: 'missing registry' } },
    { data: { id, extension: 'svg' }, error: null },
    { data: { id, extension: 'constructor' }, error: null },
    { data: { id: 'different', extension: 'jpg' }, error: null },
  ])('fails closed without privileged access: %o', async (result) => {
    mocks.maybeSingle.mockResolvedValue(result)
    const response = await get()
    expect(response.status).toBe(404)
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
    expect(mocks.createAdminClient).not.toHaveBeenCalled()
  })
  it('downloads only the approved asset without returning a storage URL', async () => {
    const response = await get()
    expect(response.status).toBe(200)
    expect(mocks.bucket).toHaveBeenCalledWith('card-media')
    expect(mocks.download).toHaveBeenCalledWith(id + '.jpg')
    expect(response.headers.get('Content-Type')).toBe('image/jpeg')
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(response.headers.get('Location')).toBeNull()
  })
  it('does not expose storage errors', async () => {
    mocks.download.mockResolvedValue({ data: null, error: { message: 'secret' } })
    const response = await get()
    expect(response.status).toBe(404)
    expect(await response.text()).toBe('')
  })
})
