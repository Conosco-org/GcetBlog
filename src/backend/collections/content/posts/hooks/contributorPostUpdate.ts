import { Forbidden, type CollectionBeforeChangeHook, type CollectionBeforeOperationHook } from 'payload'
import {
  canContributorEditStatus,
  canUpdatePost,
  isContributorReviewStatusAllowed,
  isPostEditor,
} from '@backend/lib/post-api-permissions'
import type { Post } from '@shared/types/payload-types'

const contributorFields = new Set([
  'title', 'content', 'categories', 'heroImage', 'tags', 'meta', 'slug', 'slugLock',
  '_status', 'reviewStatus',
])

export const filterContributorPostUpdate: CollectionBeforeOperationHook<'posts'> = ({ args, operation, req }) => {
  const user = req.user
  if (!user || isPostEditor(user)) return
  if (operation === 'restoreVersion') throw new Forbidden(req.t)
  if (operation !== 'update' || !('data' in args)) return
  if (user.role !== 'contributor' || args.data._status === 'published' ||
      !isContributorReviewStatusAllowed(args.data.reviewStatus)) {
    throw new Forbidden(req.t)
  }

  for (const field of Object.keys(args.data)) {
    if (!contributorFields.has(field)) Reflect.deleteProperty(args.data, field)
  }
}

export const enforceContributorPostUpdate: CollectionBeforeChangeHook<Post> = async ({ data, operation, originalDoc, req }) => {
  const user = req.user
  if (operation !== 'update' || !user || isPostEditor(user)) return data

  if (!originalDoc || !canUpdatePost(user, originalDoc) ||
      (!canContributorEditStatus(originalDoc.reviewStatus) &&
        (originalDoc.reviewStatus !== 'pending_review' || data.reviewStatus !== 'pending_review'))) {
    throw new Forbidden(req.t)
  }

  const live = await req.payload.db.findOne({
    collection: 'posts',
    where: { id: { equals: originalDoc.id } },
    select: { _status: true },
    req,
  })
  if (live && '_status' in live && live._status === 'published') throw new Forbidden(req.t)

  return data
}
