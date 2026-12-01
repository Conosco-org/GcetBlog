import { getPayload, type Where } from 'payload'
import configPromise from '@payload-config'
import { ContentManagerTabs } from './ContentManagerTabs'
import { getPostPublisherNames } from '@backend/lib/post-publishers'
import { isPostEditor } from '@backend/lib/post-api-permissions'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

// Force dynamic rendering for real-time data
export const dynamic = 'force-dynamic'
export const revalidate = 0

interface PageProps {
  searchParams: Promise<{ tab?: string; page?: string; limit?: string }>
}

export default async function ContentManagerPage({ searchParams }: PageProps) {
  const params = await searchParams
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await headers() })
  if (!user) redirect('/login')
  if (!isPostEditor(user)) redirect('/contributor')
  const activeTab = params.tab === 'comments' ? 'comments' : 'posts'
  const page = Math.max(1, parseInt(params.page || '', 10) || 1)
  const limit = Math.max(1, Math.min(100, parseInt(params.limit || '', 10) || 10))
  const published: Where = { _status: { equals: 'published' } }
  const approved: Where = { status: { equals: 'approved' } }

  const [posts, comments, categories, otherCount] = await Promise.all([
    activeTab === 'posts'
      ? payload.find({
          collection: 'posts',
          where: published,
          depth: 1,
          populate: { users: { name: true }, categories: { title: true } },
          page,
          limit,
          sort: '-updatedAt',
        })
      : null,
    activeTab === 'comments'
      ? payload.find({
          collection: 'comments',
          where: approved,
          depth: 2,
          page,
          limit,
          sort: '-createdAt',
        })
      : null,
    payload.find({ collection: 'categories', limit: 100, sort: 'title' }),
    activeTab === 'posts'
      ? payload.count({ collection: 'comments', where: approved })
      : payload.count({ collection: 'posts', where: published }),
  ])
  const publisherNames = posts ? await getPostPublisherNames(payload, posts.docs) : {}

  return (
    <div className="p-8 min-h-screen">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h1 className="text-3xl font-bold">Content Manager</h1>
            <p className="text-muted-foreground">Manage and organize all blog content</p>
          </div>
        </div>
      </div>

      <ContentManagerTabs
        activeTab={activeTab}
        limit={limit}
        otherCount={otherCount.totalDocs}
        posts={posts}
        publisherNames={publisherNames}
        categories={categories}
        comments={comments}
      />
    </div>
  )
}
