import type { MongooseAdapter } from '@payloadcms/db-mongodb'
import { type BasePayload, getFieldsToSign, jwtSign } from 'payload'
import { cookies } from 'next/headers'
import crypto from 'node:crypto'
import type { User } from '@shared/types/payload-types'

export async function createPayloadOAuthSession({
  payload,
  user,
}: { payload: BasePayload; user: User }) {
  const collectionConfig = payload.collections.users.config
  if (!collectionConfig.auth || user.isActive === false) {
    throw new Error('This account cannot sign in')
  }

  const tokenExpiration = collectionConfig.auth.tokenExpiration || 7200
  let sid: string | undefined
  let currentUser = user

  if (collectionConfig.auth.useSessions !== false) {
    sid = crypto.randomUUID()
    const now = new Date()
    const session = { id: sid, createdAt: now, expiresAt: new Date(now.getTime() + tokenExpiration * 1000) }
    const users = (payload.db as MongooseAdapter).collections.users

    // Only touch the session field, using the current account state at write time.
    const updated = await users.findOneAndUpdate(
      { _id: user.id, isActive: { $ne: false } },
      [{
        $set: {
          sessions: {
            $concatArrays: [
              {
                $filter: {
                  input: { $ifNull: ['$sessions', []] },
                  as: 'session',
                  cond: { $gt: ['$$session.expiresAt', now] },
                },
              },
              [session],
            ],
          },
        },
      }],
      { new: true, timestamps: false, updatePipeline: true },
    ).lean()
    if (!updated) throw new Error('This account cannot sign in')
    currentUser = { ...user, ...updated, id: user.id }
  }

  const fieldsToSign = getFieldsToSign({
    collectionConfig,
    email: currentUser.email,
    sid,
    user: currentUser,
  })
  const { token } = await jwtSign({ fieldsToSign, secret: payload.secret, tokenExpiration })

  const cookieName = `${payload.config.cookiePrefix || 'payload'}-token`
  const cookieStore = await cookies()
  cookieStore.set(cookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: tokenExpiration,
  })

  return { token, cookieName }
}
