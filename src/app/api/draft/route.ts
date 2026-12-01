import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { isPostEditor, getPostAuthorIds } from '@backend/lib/post-api-permissions'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  const slug = searchParams.get('slug')

  // Verify the post exists
  if (!id && !slug) {
    return new Response('Post ID or slug is required', { status: 400 })
  }

  const payload = await getPayload({ config: configPromise })

  // Verify the user has editor/admin/contributor permissions
  let user
  try {
    const result = await payload.auth({ headers: request.headers })
    user = result.user
    
    if (!user || (!isPostEditor(user) && user.role !== 'contributor')) {
      return new Response('Forbidden - You must be logged in to preview drafts.', { status: 403 })
    }
  } catch (error) {
    console.error('Auth error in draft route:', error)
    return new Response('Unauthorized - Please log in', { status: 401 })
  }

  // Prefer the immutable ID so duplicate slugs can never preview the wrong record.
  let post
  try {
    if (id) {
      post = await payload.findByID({
        collection: 'posts',
        id,
        draft: true,
        overrideAccess: false,
        user,
      })
    } else {
      const result = await payload.find({
        collection: 'posts',
        where: { slug: { equals: slug } },
        limit: 1,
        draft: true,
        overrideAccess: false,
        user,
      })
      post = result.docs[0]
    }
  } catch {
    post = null
  }

  if (!post?.slug) {
    return new Response('Post not found in database', { status: 404 })
  }

  // Contributors can only preview their own unpublished posts
  if (!isPostEditor(user)) {
    const isAuthor = getPostAuthorIds(post).includes(String(user.id))
    const isPublished = post._status === 'published'

    if (!isAuthor) {
      return new Response('Forbidden - You can only preview your own posts', { status: 403 })
    }

    if (isPublished) {
      return new Response('Forbidden - You can only preview unpublished posts', { status: 403 })
    }
  }

  // Enable Draft Mode
  const draft = await draftMode()
  draft.enable()

  // Redirect to the post
  const previewParams = new URLSearchParams({ previewId: String(post.id) })
  redirect(`/posts/${post.slug}?${previewParams.toString()}`)
}
