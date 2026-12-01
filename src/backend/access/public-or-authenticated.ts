import type { Access } from 'payload'
import { isPostEditor } from '@backend/lib/post-api-permissions'

/**
 * Editorial users can read page drafts. Published pages are public.
 */
export const publicOrAuthenticated: Access = ({ req: { user } }) => {
  if (user && isPostEditor(user)) {
    return true
  }

  return {
    _status: {
      equals: 'published',
    },
  }
}
