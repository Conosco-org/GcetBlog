import { getPayload, type Where } from 'payload'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import config from '@payload-config'
import { isPostEditor } from '@backend/lib/post-api-permissions'
import { activityActions } from '@shared/lib/activity-actions'
import type { AdminLog } from '@shared/types/payload-types'

export type ActivityLogEntry = Pick<
  AdminLog, 'id' | 'action' | 'resourceType' | 'resourceId' | 'details' | 'timestamp' | 'createdAt'
> & { actorName: string }

const legacyFilters: Record<string, string[]> = {
  approved: ['approve_post', 'approve_comment'],
  rejected: ['reject_post', 'reject_comment'],
  created: ['create_post', 'template_created'],
  updated: ['update_post', 'template_updated'],
  deleted: ['delete_post', 'delete_comment', 'newsletter_deleted', 'template_deleted'],
  template: activityActions.filter(({ value }) => value.startsWith('template_')).map(({ value }) => value),
}

export async function readActivityLogs({
  q,
  action,
  page: rawPage,
  limit,
  adminOnly = false,
}: { q?: string; action?: string; page?: string; limit: number; adminOnly?: boolean }) {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  if (!user) redirect('/login')
  if (adminOnly ? user.isAdmin !== true : !isPostEditor(user)) redirect('/contributor')

  const query = q?.trim() || ''
  const page = Math.max(1, parseInt(rawPage || '', 10) || 1)
  const conditions: Where[] = []

  if (action) {
    if (activityActions.some(({ value }) => value === action)) {
      conditions.push({ action: { equals: action } })
    } else if (Object.hasOwn(legacyFilters, action)) {
      conditions.push({ action: { in: legacyFilters[action] } })
    }
  }

  if (query) {
    const matchingActors = await payload.find({
      collection: 'users',
      where: { name: { like: query } },
      select: { name: true },
      depth: 0,
      pagination: false,
    })
    const matchingActions = activityActions
      .filter(({ label, value }) => label.toLowerCase().includes(query.toLowerCase()) || value.includes(query.toLowerCase()))
      .map(({ value }) => value)
    conditions.push({
      or: [
        { action: { in: matchingActions } },
        { resourceType: { like: query } },
        { resourceId: { like: query } },
        { details: { like: query } },
        { actorName: { like: query } },
        { user: { in: matchingActors.docs.map(({ id }) => id) } },
      ],
    })
  }

  const logs = await payload.find({
    collection: 'admin-logs',
    limit,
    page,
    sort: ['-timestamp', '-createdAt', '-id'],
    depth: 1,
    populate: { users: { name: true } },
    select: {
      action: true,
      resourceType: true,
      resourceId: true,
      user: true,
      actorName: true,
      details: true,
      timestamp: true,
      createdAt: true,
    },
    where: conditions.length > 0 ? { and: conditions } : undefined,
  })

  const entries: ActivityLogEntry[] = logs.docs.map(({ user: actor, actorName, ...log }) => ({
    ...log,
    actorName: actorName || (typeof actor === 'object' && actor?.name) || 'Unknown user',
  }))

  return {
    logs: entries,
    totalPages: logs.totalPages,
    currentPage: logs.page ?? page,
    totalItems: logs.totalDocs,
    pageSize: limit,
    query,
    actionFilter: action || '',
  }
}
