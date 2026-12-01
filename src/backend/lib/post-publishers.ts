import type { Payload } from 'payload'
import type { Post } from '@shared/types/payload-types'

function userId(user: Post['publishedBy']): string | undefined {
  return typeof user === 'string' ? user : user?.id
}

export async function getPostPublisherNames(payload: Payload, posts: Post[]) {
  const publisherIds = new Map<string, string>()
  const missing = []
  for (const post of posts) {
    const id = userId(post.publishedBy) ?? userId(post.approvedBy)
    if (id) publisherIds.set(post.id, id)
    else missing.push(post.id)
  }

  if (missing.length > 0) {
    const history = await payload.find({
      collection: 'admin-logs',
      where: {
        resourceType: { equals: 'posts' },
        action: { in: ['approve_post', 'publish_post'] },
        resourceId: { in: missing },
      },
      select: { resourceId: true, user: true },
      depth: 0,
      pagination: false,
      sort: ['-timestamp', '-createdAt', '-id'],
    })

    for (const log of history.docs) {
      const id = userId(log.user)
      if (!publisherIds.has(log.resourceId) && id) publisherIds.set(log.resourceId, id)
    }
  }

  if (publisherIds.size === 0) return {}

  const { docs: users } = await payload.find({
    collection: 'users',
    where: { id: { in: [...new Set(publisherIds.values())] } },
    select: { name: true },
    depth: 0,
    pagination: false,
  })
  const names = new Map(users.map(({ id, name }) => [id, name]))

  return Object.fromEntries(
    [...publisherIds].map(([post, actor]) => [post, names.get(actor) || 'Unknown']),
  )
}
