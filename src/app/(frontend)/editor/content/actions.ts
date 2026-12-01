'use server'

import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { isPostEditor } from '@backend/lib/post-api-permissions'

export async function deletePost(postId: string) {
  try {
    const payload = await getPayload({ config: configPromise })
    const requestHeaders = await headers()

    // Authenticate the request
    const { user } = await payload.auth({ headers: requestHeaders })

    // Allow both editors and admins
    if (!user || !isPostEditor(user)) {
      throw new Error('Editor or admin access required')
    }

    // Get the post first to check status and get slug (use depth 0 to avoid relation issues)
    const post = await payload.findByID({
      collection: 'posts',
      id: postId,
      overrideAccess: true,
      depth: 0,
    })

    if (!post) {
      throw new Error('Post not found')
    }

    // Delete directly - Payload will handle unpublishing internally
    await payload.delete({
      collection: 'posts',
      id: postId,
      overrideAccess: true,
      depth: 0,
      user,
    })

    revalidatePath('/editor/content')
    revalidatePath('/posts')
    revalidatePath(`/posts/${post.slug}`)
    revalidatePath('/')

    return { success: true, message: 'Post deleted successfully' }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : 'Failed to delete post',
    }
  }
}

export async function unpublishPost(postId: string) {
  try {
    const payload = await getPayload({ config: configPromise })
    const requestHeaders = await headers()

    // Authenticate the request
    const { user } = await payload.auth({ headers: requestHeaders })

    // Allow both editors and admins
    if (!user || !isPostEditor(user)) {
      throw new Error('Editor or admin access required')
    }

    // Get the post
    const post = await payload.findByID({
      collection: 'posts',
      id: postId,
    })

    if (!post) {
      throw new Error('Post not found')
    }

    if (post._status !== 'published') {
      throw new Error('Post is not published')
    }

    // Unpublish the post
    await payload.update({
      collection: 'posts',
      id: postId,
      data: {
        _status: 'draft',
        reviewStatus: 'draft',
      },
      user,
    })

    revalidatePath('/editor/content')
    revalidatePath('/posts')
    revalidatePath(`/posts/${post.slug}`)
    revalidatePath('/')

    return { success: true, message: 'Post unpublished successfully' }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : 'Failed to unpublish post',
    }
  }
}
