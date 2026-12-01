import type { Access } from 'payload'
import { isPostEditor } from '@backend/lib/post-api-permissions'

/**
 * Access control: allows users with admin or editor role.
 * Used for content management operations.
 */
export const isAdminOrEditor: Access = ({ req: { user } }) => Boolean(user && isPostEditor(user))
