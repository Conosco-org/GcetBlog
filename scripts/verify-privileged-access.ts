import assert from 'node:assert/strict'
import type { Access } from 'payload'
import config from '../src/backend/payload.config'

const built = await config
const contributor = { id: 'contributor', collection: 'users', role: 'contributor' }
const reader = { id: 'reader', collection: 'users' }
const editor = { id: 'editor', collection: 'users', role: 'editor' }
const admin = { ...editor, id: 'admin', isAdmin: true }

function check(access: Access | undefined, user: object | null) {
  assert.ok(access, 'Expected an explicit access policy')
  return access({ req: { user } } as Parameters<Access>[0])
}

for (const slug of ['header', 'footer', 'archive-config']) {
  const global = built.globals.find((global) => global.slug === slug)
  for (const user of [null, reader, contributor, editor]) {
    assert.equal(await check(global?.access.update, user), false, slug)
  }
  assert.equal(await check(global?.access.update, admin), true, slug)
}

const collections = new Map(built.collections.map((collection) => [collection.slug, collection]))
for (const slug of ['posts', 'pages', 'newsletters'] as const) {
  const access = collections.get(slug)?.access.readVersions
  for (const user of [null, reader, contributor]) {
    assert.equal(await check(access, user), false, slug)
  }
  assert.equal(await check(access, editor), true, slug)
}

for (const slug of ['redirects', 'forms', 'search'] as const) {
  const access = collections.get(slug)?.access
  for (const action of ['create', 'update', 'delete'] as const) {
    assert.equal(await check(access?.[action], reader), false, `${slug} ${action}`)
    assert.equal(await check(access?.[action], contributor), false, `${slug} ${action}`)
    assert.equal(await check(access?.[action], admin), !(slug === 'search' && action === 'create'), `${slug} ${action}`)
  }
}

const submissions = collections.get('form-submissions')?.access
assert.equal(await check(submissions?.create, null), true)
assert.equal(await check(submissions?.read, contributor), false)
assert.equal(await check(submissions?.delete, contributor), false)
assert.equal(await check(submissions?.read, admin), true)

const feedback = collections.get('feedback')?.access
assert.deepEqual(await check(feedback?.read, contributor), {
  or: [{ contributor: { equals: contributor.id } }, { editor: { equals: contributor.id } }],
})
for (const action of ['create', 'update', 'delete'] as const) {
  assert.equal(await check(feedback?.[action], contributor), false)
}

for (const slug of ['comments', 'newsletter-subscribers'] as const) {
  const create = collections.get(slug)?.access.create
  assert.equal(await check(create, null), false, slug)
  assert.equal(await check(create, contributor), false, slug)
}
assert.equal(await check(collections.get('newsletter-subscribers')?.access.create, editor), true)

console.log('Privileged access checks passed')
