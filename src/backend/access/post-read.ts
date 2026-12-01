import type { Access, Where } from 'payload'
import { isPostEditor } from '@backend/lib/post-api-permissions'

export const postRead: Access = ({ req: { user } }) => {
  if (user && isPostEditor(user)) return true

  const published = { _status: { equals: 'published' } }
  if (user?.role !== 'contributor') return published

  const ownDrafts: Where = { _status: { equals: 'draft' }, authors: { in: [user.id] } }
  return { or: [published, ownDrafts] }
}
