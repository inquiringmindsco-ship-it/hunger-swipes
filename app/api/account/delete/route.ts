import { NextRequest, NextResponse } from 'next/server'
import { isOwnedManagedPhotoUrl } from '@/lib/food'
import { replaceRemovedCommunityPlaceImage } from '@/lib/place-images'
import { getRequestUser } from '@/lib/server-auth'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

export async function DELETE(request: NextRequest) {
  const user = await getRequestUser(request)
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
  }

  const admin = getSupabaseAdmin()
  if (!admin) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 })
  }

  try {
    const { data: posts, error: postsError } = await admin
      .from('community_food_posts')
      .update({ status: 'removed', moderation_status: 'removed' })
      .eq('user_id', user.id)
      .select('place_id, photo_url')
    if (postsError) throw postsError

    const photoPaths = new Set<string>()
    const storagePrefix = '/storage/v1/object/public/dish-photos/'
    for (const post of posts ?? []) {
      await replaceRemovedCommunityPlaceImage(admin, post.place_id, post.photo_url)
      if (isOwnedManagedPhotoUrl(post.photo_url, user.id)) {
        photoPaths.add(decodeURIComponent(new URL(post.photo_url).pathname.slice(storagePrefix.length)))
      }
    }

    // Leave post records in place until media cleanup succeeds so a retry can recover.
    if (photoPaths.size) {
      const { error } = await admin.storage.from('dish-photos').remove([...photoPaths])
      if (error) throw error
    }

    const { error: hideRecipesError } = await admin.from('recipes')
      .update({ status: 'removed', published: false })
      .eq('creator_user_id', user.id)
    if (hideRecipesError) throw hideRecipesError

    const { error: handlesError } = await admin.from('handles')
      .delete()
      .eq('owner_type', 'user')
      .eq('owner_id', user.id)
    if (handlesError) throw handlesError

    const { error: profilesError } = await admin.from('food_profiles')
      .delete()
      .eq('owner_type', 'user')
      .eq('owner_id', user.id)
    if (profilesError) throw profilesError

    const { error: removePostsError } = await admin.from('community_food_posts').delete().eq('user_id', user.id)
    if (removePostsError) throw removePostsError

    const { error } = await admin.auth.admin.deleteUser(user.id)
    if (error) throw error

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Account deletion failed:', error)
    return NextResponse.json({ error: 'Account deletion failed. Please try again or contact support.' }, { status: 500 })
  }
}
