import { getPayload, type Where } from 'payload'
import configPromise from '@payload-config'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getActiveArchiveWhere } from '@backend/archive/service'
import { isPostEditor } from '@backend/lib/post-api-permissions'
import { EditorDraftsClient } from './EditorDraftsClient'

export const dynamic = 'force-dynamic'
export const revalidate = 0

interface PageProps {
  searchParams: Promise<{ page?: string; q?: string; tab?: string }>
}

export default async function EditorDraftsPage({ searchParams }: PageProps) {
  const payload = await getPayload({ config: configPromise })
  const requestHeaders = await headers()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user) {
    redirect('/login')
  }

  if (!isPostEditor(user)) {
    redirect('/dashboard')
  }

  const params = await searchParams
  const page = Math.max(1, parseInt(params.page || '', 10) || 1)
  const query = params.q?.trim() || ''
  const pageSize = 12
  const studentArticles = params.tab === 'students'
  const authorIds = studentArticles
    ? (await payload.find({
        collection: 'users',
        where: { role: { equals: 'contributor' } },
        select: { role: true },
        depth: 0,
        pagination: false,
      })).docs.map((author) => author.id)
    : [user.id]

  const conditions: Where[] = [
    { _status: { equals: 'draft' } },
    { authors: { in: authorIds } },
    getActiveArchiveWhere(),
  ]
  if (query) conditions.push({ title: { like: query } })

  const drafts = await payload.find({
    collection: 'posts',
    where: { and: conditions },
    draft: true,
    depth: 0,
    select: {
      title: true,
      slug: true,
      updatedAt: true,
      reviewStatus: true,
      authors: true,
      populatedAuthors: true,
    },
    limit: pageSize,
    page,
    sort: '-updatedAt',
  })

  return (
    <div className="p-8 min-h-screen">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Drafts</h1>
      </div>

      <nav aria-label="Drafts" className="mb-6 flex gap-6 border-b">
        {[
          { label: 'My Drafts', href: '/editor/drafts', active: !studentArticles },
          { label: 'Student Articles', href: '/editor/drafts?tab=students', active: studentArticles },
        ].map(({ label, href, active }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={active ? 'border-b-2 border-primary pb-2 font-medium text-primary' : 'pb-2 text-muted-foreground'}
          >
            {label}
          </Link>
        ))}
      </nav>

      <EditorDraftsClient
        drafts={drafts.docs}
        totalPages={drafts.totalPages}
        currentPage={drafts.page || 1}
        totalItems={drafts.totalDocs}
        studentArticles={studentArticles}
        query={query}
      />
    </div>
  )
}
