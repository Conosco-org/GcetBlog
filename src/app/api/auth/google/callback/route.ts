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

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const code = searchParams.get('code')
  const state = searchParams.get('state')
  if (searchParams.has('error')) return oauthLoginError(request, 'Google sign-in was cancelled.')

  if (!code || !state || request.cookies.get('google-oauth-state')?.value !== state) {
    return oauthLoginError(request, 'Invalid Google sign-in response. Please try again.')
  }

  try {
    const clientId = process.env.GOOGLE_CLIENT_ID
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET
    if (!clientId || !clientSecret) return oauthLoginError(request, 'Google sign-in is not configured.')

    const proto = request.headers.get('x-forwarded-proto') || 'http'
    const host = request.headers.get('host') || 'localhost:3000'
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${proto}://${host}/api/auth/google/callback`
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    })
    if (!response.ok) return oauthLoginError(request, 'Failed to authenticate with Google.')

    const { id_token } = await response.json()
    if (typeof id_token !== 'string') return oauthLoginError(request, 'Google did not return an identity.')

    const { payload: claims } = await jwtVerify(id_token, googleKeys, {
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: clientId,
      requiredClaims: ['sub', 'exp'],
    })
    const email = normalizeOAuthEmail(claims.email)
    const subject = claims.sub
    if (!subject || claims.email_verified !== true) {
      return oauthLoginError(request, 'Use a Google account with a verified email address.')
    }

    const googleManagesEmail = email?.endsWith('@gmail.com') || (typeof claims.hd === 'string' && claims.hd.length > 0)
    const payload = await getPayload({ config })
    const account = await resolveOAuthAccount(payload, { provider: 'google', subject }, {
      email: googleManagesEmail ? email : null,
      name: claims.name,
      unavailableMessage: 'Use a Gmail or Google Workspace address to create an account with Google.',
    })
    return await completeOAuthSignIn(request, payload, 'google', account)
  } catch (error) {
    if (error instanceof OAuthEnrollmentError) return oauthLoginError(request, error.message)
    console.error('Google sign-in failed:', error instanceof Error ? error.message : 'Unknown error')
    return oauthLoginError(request, 'An error occurred during Google sign-in.')
  }
}
