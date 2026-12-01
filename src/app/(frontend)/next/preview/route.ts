import { getPayload } from 'payload'

import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import { NextRequest } from 'next/server'

import configPromise from '@payload-config'
import { isPostEditor } from '@backend/lib/post-api-permissions'

export async function GET(req: NextRequest): Promise<Response> {
  const payload = await getPayload({ config: configPromise })

  const { searchParams } = new URL(req.url)

  const collection = searchParams.get('collection')
  const slug = searchParams.get('slug')
  const previewSecret = searchParams.get('previewSecret')

  if (!process.env.PREVIEW_SECRET || previewSecret !== process.env.PREVIEW_SECRET) {
    return new Response('You are not allowed to preview this page', { status: 403 })
  }

  if ((collection !== 'posts' && collection !== 'pages') || !slug || !/^[\p{L}\p{N}_-]+$/u.test(slug)) {
    return new Response('Insufficient search params', { status: 404 })
  }

  let user

  try {
    const auth = await payload.auth({ headers: req.headers })
    user = auth.user
  } catch (error) {
    payload.logger.error({ err: error }, 'Error verifying token for live preview')
    return new Response('You are not allowed to preview this page', { status: 403 })
  }

  const draft = await draftMode()

  if (!user || !isPostEditor(user)) {
    draft.disable()
    return new Response('You are not allowed to preview this page', { status: 403 })
  }

  draft.enable()

  redirect(`${collection === 'posts' ? '/posts' : ''}/${encodeURIComponent(slug)}`)
}
