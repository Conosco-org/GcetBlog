import type { Payload, PayloadRequest } from 'payload'
import type { AdminLog } from '@shared/types/payload-types'

interface LogActivityParams {
  action: AdminLog['action']
  actor: { id: string; name?: string | null }
  resourceType: AdminLog['resourceType']
  resourceId: string
  resourceTitle?: string
  details?: string
  ipAddress?: string
}

export async function logActivity(payload: Payload, params: LogActivityParams, req?: PayloadRequest) {
  try {
    await payload.create({
      collection: 'admin-logs',
      data: {
        action: params.action,
        resourceType: params.resourceType,
        resourceId: params.resourceId,
        user: params.actor.id,
        actorName: params.actor.name,
        details: params.details || params.resourceTitle || '',
        timestamp: new Date().toISOString(),
        ipAddress: params.ipAddress,
      },
      overrideAccess: true,
      req,
      depth: 0,
    })
  } catch (error) {
    payload.logger.error({
      err: error,
      msg: 'Failed to log activity',
      action: params.action,
      resourceId: params.resourceId,
    })
  }
}
