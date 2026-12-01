import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionBeforeChangeHook,
  CollectionBeforeOperationHook,
} from 'payload'
import { logActivity } from '@backend/lib/log-activity'
import { isPostEditor } from '@backend/lib/post-api-permissions'
import type { AdminLog, Post } from '@shared/types/payload-types'

export const trackPostWriteMode: CollectionBeforeOperationHook<'posts'> = ({ args, context, operation }) => {
  if (operation === 'create' || operation === 'update') {
    context.savingPostDraft = 'draft' in args && args.draft === true
    context.autosavingPost = 'autosave' in args && args.autosave === true
    context.postActions = new Map<string, AdminLog['action']>()
  }
}

export const trackPublication: CollectionBeforeChangeHook<Post> = async ({
  context, data, operation, originalDoc, req,
}) => {
  delete data.publishedBy
  const actor = req.user
  const status = data._status ?? originalDoc?._status
  const editor = actor && isPostEditor(actor) ? actor : null
  if (editor && status === 'published' && (!context.savingPostDraft || data._status === 'published')) {
    if (originalDoc?.reviewStatus === 'pending_review' || data.reviewStatus === 'pending_review') {
      data.reviewStatus = 'approved'
    }
  }

  if (operation === 'create') {
    if (status === 'published' && editor) data.publishedBy = editor.id
    return data
  }

  if (!originalDoc || status === undefined || (context.savingPostDraft && data._status !== 'published')) {
    return data
  }

  // Payload hooks receive the latest version, which can differ from the live document.
  const live = await req.payload.db.findOne({
    collection: 'posts',
    where: { id: { equals: originalDoc.id } },
    select: { _status: true, publishedBy: true },
    req,
  }) as Pick<Post, '_status' | 'publishedBy'> | null
  const wasPublished = live?._status === 'published'
  const actions = context.postActions as Map<string, AdminLog['action']> | undefined

  if (status === 'published') {
    data.publishedBy = wasPublished ? live.publishedBy ?? null : editor?.id ?? null
    if (!wasPublished) {
      const approved = originalDoc.reviewStatus === 'pending_review' || typeof context.postApprovalNotes === 'string'
      actions?.set(originalDoc.id, approved ? 'approve_post' : 'publish_post')
    }
  } else if (wasPublished) {
    actions?.set(originalDoc.id, 'unpublish_post')
  }
  return data
}

export const logPostChange: CollectionAfterChangeHook<Post> = async ({
  context, doc, operation, previousDoc, req,
}) => {
  if (!req.user || !isPostEditor(req.user) || context.autosavingPost) return doc

  const actions = context.postActions as Map<string, AdminLog['action']> | undefined
  let action = actions?.get(doc.id)
  let notes = ''

  if (action === 'approve_post' || typeof context.postApprovalNotes === 'string') {
    action = 'approve_post'
    notes = typeof context.postApprovalNotes === 'string' ? context.postApprovalNotes : ''
  } else if (previousDoc?.reviewStatus === 'pending_review' && doc.reviewStatus === 'requesting_changes') {
    action = 'reject_post'
    notes = doc.editorFeedback || ''
  } else if (operation === 'create') {
    action = doc._status === 'published' ? 'publish_post' : 'create_post'
  }

  await logActivity(req.payload, {
    actor: req.user,
    action: action ?? 'update_post',
    resourceType: 'posts',
    resourceId: doc.id,
    details: notes ? `${doc.title} — ${notes}` : doc.title,
  }, req)
  return doc
}

export const logPostDeletion: CollectionAfterDeleteHook<Post> = async ({ context, doc, req }) => {
  if (!req.user || !isPostEditor(req.user)) return doc

  const rejection = typeof context.postRejectionReason === 'string' ? context.postRejectionReason : null
  await logActivity(req.payload, {
    actor: req.user,
    action: rejection === null ? 'delete_post' : 'reject_post',
    resourceType: 'posts',
    resourceId: doc.id,
    details: rejection ? `${doc.title} — ${rejection}` : doc.title,
  }, req)
  return doc
}
