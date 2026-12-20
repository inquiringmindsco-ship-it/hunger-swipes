import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { DELETE } from '@/app/api/account/delete/route'
import { POST } from '@/app/api/community-posts/route'

const mocks = vi.hoisted(() => ({
  admin: vi.fn(),
  classify: vi.fn(),
  fingerprint: vi.fn(),
  replaceImage: vi.fn(),
}))

vi.mock('@/lib/server-auth', () => ({ getRequestUser: async () => ({ id: 'reviewer' }) }))
vi.mock('@/lib/supabase-admin', () => ({ getSupabaseAdmin: mocks.admin }))
vi.mock('@/lib/place-images', () => ({
  promoteApprovedCommunityPlaceImage: vi.fn(),
  replaceRemovedCommunityPlaceImage: mocks.replaceImage,
}))
vi.mock('@/lib/moderation', () => ({
  classifyFoodImage: mocks.classify,
  computeImageFingerprint: mocks.fingerprint,
  hammingDistance: vi.fn(),
}))
vi.mock('@/lib/food', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/lib/food')>(),
  isOwnedManagedPhotoUrl: () => true,
  mapCommunityPost: (post: unknown) => post,
}))

const photoUrl = 'https://example.com/storage/v1/object/public/dish-photos/reviewer/dish-photos/food.jpg'

beforeEach(() => vi.clearAllMocks())

describe('App Store release API safeguards', () => {
  it('uses the server moderation decision and fingerprint when a community post is submitted', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('image')))
    mocks.fingerprint.mockResolvedValue({ imageHash: 'server-hash', perceptualHash: 'server-perceptual-hash' })
    mocks.classify.mockResolvedValue({ status: 'pending_review', confidence: 0, reasons: ['Manual review'] })
    const insert = vi.fn((record) => ({
      select: () => ({ single: async () => ({ data: { id: 'new-post', ...record } }) }),
    }))
    mocks.admin.mockReturnValue({
      from: (table: string) => {
        if (table === 'places') {
          return { select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'place' } }) }) }) }) }
        }
        if (table === 'community_food_posts') {
          return { insert, select: () => ({ neq: () => ({ or: () => ({ limit: async () => ({ data: [] }) }) }) }) }
        }
        return { insert: vi.fn() }
      },
    })

    try {
      const request = new NextRequest('https://hungerswipes.com/api/community-posts', {
        method: 'POST',
        body: JSON.stringify({
          place_id: 'place',
          dish_name: 'Chocolate cake',
          photo_url: photoUrl,
          image_hash: 'client-hash',
          moderation_status: 'approved',
        }),
      })
      expect((await POST(request)).status).toBe(201)
      expect(mocks.classify).toHaveBeenCalledWith(photoUrl)
      expect(insert).toHaveBeenCalledWith(expect.objectContaining({
        image_hash: 'server-hash',
        moderation_status: 'pending_review',
      }))
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('keeps the account and post records available for retry if photo removal fails', async () => {
    const deleteUser = vi.fn()
    const removePosts = vi.fn()
    const remove = vi.fn(async () => ({ error: { message: 'Storage unavailable' } }))
    const update = vi.fn(() => ({
      eq: () => ({ select: async () => ({ data: [{ place_id: 'place', photo_url: photoUrl }] }) }),
    }))
    mocks.admin.mockReturnValue({
      from: () => ({ update, delete: removePosts }),
      storage: { from: () => ({ remove }) },
      auth: { admin: { deleteUser } },
    })
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const response = await DELETE(new NextRequest('https://hungerswipes.com/api/account/delete', { method: 'DELETE' }))

    expect(response.status).toBe(500)
    expect(update).toHaveBeenCalledWith({ status: 'removed', moderation_status: 'removed' })
    expect(remove).toHaveBeenCalledWith(['reviewer/dish-photos/food.jpg'])
    expect(removePosts).not.toHaveBeenCalled()
    expect(deleteUser).not.toHaveBeenCalled()
  })
})
