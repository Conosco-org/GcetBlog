import assert from 'node:assert/strict'
import type { Payload } from 'payload'
import { normalizeOAuthEmail, OAuthEnrollmentError, resolveOAuthAccount } from '../src/backend/auth/oauth-accounts'
import { safeSignInRedirect } from '../src/shared/lib/safe-sign-in-redirect'

const accounts: Record<string, unknown>[] = [
  { id: 'staff', email: 'existing@example.com', role: 'editor' },
  { id: 'google-user', email: 'first@gmail.com', googleSubId: 'google-member' },
  { id: 'ms-user', email: 'existing@gcet.edu.in', microsoftSubId: 'ms-member', microsoftTenantId: 'gcet' },
]
const payload = {
  find: async ({ where }: { where: Record<string, { equals: unknown }> }) => ({
    docs: accounts.filter((account) => Object.entries(where).every(([key, rule]) => account[key] === rule.equals)),
  }),
  create: async ({ data }: { data: Record<string, unknown> }) => {
    const account = { id: String(accounts.length), ...data }
    accounts.push(account)
    return account
  },
} as unknown as Payload

const enrollment = { email: 'existing@example.com', name: 'New member', unavailableMessage: 'Email unavailable' }
const newGoogleIdentity = { provider: 'google', subject: 'new-google-member' } as const
const microsoftIdentity = { provider: 'microsoft', subject: 'ms-member', tenant: 'gcet' } as const

await assert.rejects(() => resolveOAuthAccount(payload, newGoogleIdentity, enrollment), OAuthEnrollmentError)
await assert.rejects(() => resolveOAuthAccount(payload, newGoogleIdentity, { ...enrollment, email: null }), OAuthEnrollmentError)
assert.equal(accounts.length, 3)
assert.equal(accounts[0].googleSubId, undefined)
assert.equal(accounts[0].role, 'editor')

const google = await resolveOAuthAccount(payload, { provider: 'google', subject: 'google-member' }, enrollment)
assert.equal(google.user.id, 'google-user')
assert.equal(google.created, false)
const microsoft = await resolveOAuthAccount(payload, microsoftIdentity, enrollment)
assert.equal(microsoft.user.id, 'ms-user')
assert.equal(microsoft.created, false)
await assert.rejects(
  () => resolveOAuthAccount(payload, { ...microsoftIdentity, tenant: 'other' }, {
    ...enrollment, email: 'existing@gcet.edu.in',
  }),
  OAuthEnrollmentError,
)

const createdGoogle = await resolveOAuthAccount(payload, newGoogleIdentity, { ...enrollment, email: 'new@gmail.com' })
const createdMicrosoft = await resolveOAuthAccount(payload, { ...microsoftIdentity, subject: 'new-ms-member' }, {
  ...enrollment, email: 'new@gcet.edu.in',
})
assert.equal(createdGoogle.created, true)
assert.equal(createdGoogle.user.role, 'contributor')
assert.deepEqual(createdGoogle.user.linkedProviders, ['google'])
assert.equal(createdMicrosoft.created, true)
assert.equal(createdMicrosoft.user.microsoftTenantId, 'gcet')
assert.deepEqual(createdMicrosoft.user.linkedProviders, ['microsoft'])
assert.equal(normalizeOAuthEmail(' Member@GCET.edu.in '), 'member@gcet.edu.in')
assert.equal(normalizeOAuthEmail('unavailable'), null)
assert.equal(safeSignInRedirect('/editor?tab=drafts'), '/editor?tab=drafts')
assert.equal(safeSignInRedirect('//example.com'), undefined)

console.log('OAuth enrollment verification passed')
