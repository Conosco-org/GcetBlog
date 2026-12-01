import type { Access } from 'payload'
import { isPostEditor } from '@backend/lib/post-api-permissions'

/**
 * Contributors can only access their own content.
 * Editors and admins have full access to all content.
 */
export const contributorOwn: Access = ({ req: { user } }) => {
  if (!user) return false

  if (isPostEditor(user)) return true
  if (user.role !== 'contributor') return false

  return {
    authors: { in: [user.id] },
    _status: { not_equals: 'published' },
  }
}
