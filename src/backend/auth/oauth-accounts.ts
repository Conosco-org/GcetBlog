import { randomBytes } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import type { Payload, Where } from 'payload'
import { createPayloadOAuthSession } from './oauth-session'
import { verifiedOAuthEnrollment } from '@backend/collections/users/users'
import { safeSignInRedirect } from '@shared/lib/safe-sign-in-redirect'

type OAuthIdentity =
  | { provider: 'google'; subject: string }
  | { provider: 'microsoft'; subject: string; tenant: string }

export class OAuthEnrollmentError extends Error {}

export function normalizeOAuthEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const email = value.trim().toLowerCase()
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null
}

export async function resolveOAuthAccount(
  payload: Payload,
  identity: OAuthIdentity,
  enrollment: { email: string | null; name: unknown; unavailableMessage: string },
) {
  const identityFields = identity.provider === 'google'
    ? { googleSubId: identity.subject }
    : { microsoftSubId: identity.subject, microsoftTenantId: identity.tenant }
  const identityQuery: Where = Object.fromEntries(
    Object.entries(identityFields).map(([field, value]) => [field, { equals: value }]),
  )

  const lookup = async (where: Where) => {
    const { docs } = await payload.find({
      collection: 'users',
      where,
      depth: 0,
      limit: 1,
      overrideAccess: true,
    })
    return docs[0]
  }

  const linked = await lookup(identityQuery)
  if (linked) return { user: linked, created: false }

  const { email } = enrollment
  if (!email) throw new OAuthEnrollmentError(enrollment.unavailableMessage)

  const emailQuery = { email: { equals: email } }
  const conflict = () => new OAuthEnrollmentError(
    'This email is already used by a blog account. Sign in with its existing method or contact the blog administrator.',
  )
  if (await lookup(emailQuery)) {
    const concurrent = await lookup(identityQuery)
    if (concurrent) return { user: concurrent, created: false }
    throw conflict()
  }

  const name = typeof enrollment.name === 'string' ? enrollment.name.trim() : ''
  try {
    const user = await payload.create({
      collection: 'users',
      data: {
        ...identityFields,
        name: name || email.split('@')[0],
        email,
        password: randomBytes(32).toString('base64url'),
        role: 'contributor',
        linkedProviders: [identity.provider],
      },
      context: { oauthEnrollment: verifiedOAuthEnrollment },
      overrideAccess: true,
    })
    return { user, created: true }
  } catch (error) {
    const concurrent = await lookup(identityQuery)
    if (concurrent) return { user: concurrent, created: false }
    if (await lookup(emailQuery)) throw conflict()
    throw error
  }
}

export async function completeOAuthSignIn(
  request: NextRequest,
  payload: Payload,
  provider: OAuthIdentity['provider'],
  account: Awaited<ReturnType<typeof resolveOAuthAccount>>,
) {
  const { user, created } = account
  const { token, cookieName } = await createPayloadOAuthSession({ payload, user })
  const defaultPath = user.isAdmin ? '/admin-dashboard' : user.role === 'editor' ? '/editor' : '/contributor'
  const savedRedirect = safeSignInRedirect(request.cookies.get(`${provider}-oauth-redirect`)?.value)
  const destination = new URL((!created && savedRedirect) || defaultPath, request.url)
  const response = NextResponse.redirect(destination)
  const tokenExpiration = payload.collections.users.config.auth?.tokenExpiration || 7200

  response.cookies.set(cookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: tokenExpiration,
  })
  response.cookies.delete(`${provider}-oauth-state`)
  response.cookies.delete(`${provider}-oauth-redirect`)
  return response
}

export function oauthLoginError(request: NextRequest, message: string) {
  const url = new URL('/login', request.url)
  url.searchParams.set('message', message)
  return NextResponse.redirect(url)
}
