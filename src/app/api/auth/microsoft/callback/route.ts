import { type NextRequest } from 'next/server'
import { getPayload } from 'payload'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import config from '@payload-config'
import {
  completeOAuthSignIn,
  normalizeOAuthEmail,
  OAuthEnrollmentError,
  oauthLoginError,
  resolveOAuthAccount,
} from '@backend/auth/oauth-accounts'

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const code = searchParams.get('code')
  const state = searchParams.get('state')
  if (searchParams.has('error')) return oauthLoginError(request, 'Microsoft sign-in failed or was cancelled.')

  if (!code || !state || request.cookies.get('microsoft-oauth-state')?.value !== state) {
    return oauthLoginError(request, 'Invalid Microsoft sign-in response. Please try again.')
  }

  try {
    const tenant = process.env.MICROSOFT_TENANT_ID
    const clientId = process.env.MICROSOFT_CLIENT_ID
    const clientSecret = process.env.MICROSOFT_CLIENT_SECRET
    if (!tenant || !clientId || !clientSecret) return oauthLoginError(request, 'Microsoft sign-in is not configured.')

    const proto = request.headers.get('x-forwarded-proto') || 'http'
    const host = request.headers.get('host') || 'localhost:3000'
    const redirectUri = process.env.MICROSOFT_REDIRECT_URI || `${proto}://${host}/api/auth/microsoft/callback`
    const authority = `https://login.microsoftonline.com/${tenant}`
    const response = await fetch(`${authority}/oauth2/v2.0/token`, {
      method: 'POST',
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    })
    if (!response.ok) return oauthLoginError(request, 'Failed to authenticate with Microsoft.')

    const { id_token } = await response.json()
    if (typeof id_token !== 'string') return oauthLoginError(request, 'Microsoft did not return an identity.')

    const keys = createRemoteJWKSet(new URL(`${authority}/discovery/v2.0/keys`))
    const issuer = `${authority}/v2.0`
    const { payload: claims } = await jwtVerify(id_token, keys, {
      issuer,
      audience: clientId,
      requiredClaims: ['tid', 'oid', 'exp'],
    })
    if (claims.tid !== tenant || typeof claims.oid !== 'string' || !claims.oid) {
      return oauthLoginError(request, 'Use your GCET Microsoft work or school account.')
    }

    const email = normalizeOAuthEmail(claims.preferred_username ?? claims.upn)
    const tenantIdentity = !claims.idp || claims.idp === issuer || claims.idp === `https://sts.windows.net/${tenant}/`

    const payload = await getPayload({ config })
    const account = await resolveOAuthAccount(
      payload,
      { provider: 'microsoft', subject: claims.oid, tenant },
      {
        email: tenantIdentity && email?.endsWith('@gcet.edu.in') ? email : null,
        name: claims.name,
        unavailableMessage: 'Use your GCET Microsoft work or school account to create a contributor account.',
      },
    )
    return await completeOAuthSignIn(request, payload, 'microsoft', account)
  } catch (error) {
    if (error instanceof OAuthEnrollmentError) return oauthLoginError(request, error.message)
    console.error('Microsoft sign-in failed:', error instanceof Error ? error.message : 'Unknown error')
    return oauthLoginError(request, 'An error occurred during Microsoft sign-in.')
  }
}
