import type { PaginatedDocs } from 'payload'
import { Card } from '@/frontend/components/ui/card'
import { buttonVariants } from '@frontend/components/ui/button'
import { Plus } from 'lucide-react'
import Link from 'next/link'
import { TabLinkStatus } from '@frontend/components/base/TabLinkStatus'
import ContentManagerClient from './ContentManagerClient'
import { ContentManagerComments } from './ContentManagerComments'
import type { Comment, Post, Category } from '@/shared/types/payload-types'

interface ContentManagerTabsProps {
  activeTab: 'posts' | 'comments'
  limit: number
  otherCount: number
  publisherNames: Record<string, string>
  posts: PaginatedDocs<Post> | null
  categories: PaginatedDocs<Category>
  comments: PaginatedDocs<Comment> | null
}

export function ContentManagerTabs({
  activeTab,
  limit,
  otherCount,
  publisherNames,
  posts,
  categories,
  comments,
}: ContentManagerTabsProps) {
  const views = [
    { tab: 'posts', label: 'Posts', count: posts?.totalDocs ?? otherCount },
    { tab: 'comments', label: 'Comments', count: comments?.totalDocs ?? otherCount },
  ]

  return (
    <>
      <Card className="mb-6 flex flex-wrap items-center justify-between gap-2 p-2 sm:px-4">
        <nav aria-label="Content manager views" className="grid w-full grid-cols-2 gap-1 sm:flex sm:w-auto">
          {views.map(({ tab, label, count }) => (
            <Link
              key={tab}
              href={{ pathname: '/editor/content', query: { tab, ...(limit !== 10 ? { limit } : {}) } }}
              aria-current={activeTab === tab ? 'page' : undefined}
              className={buttonVariants({ variant: activeTab === tab ? 'secondary' : 'ghost' })}
            >
              {label} ({count})
              <TabLinkStatus />
            </Link>
          ))}
        </nav>
        {activeTab === 'posts' && (
          <Link href="/editor/posts/create" className={buttonVariants({ size: 'sm' })}>
            <Plus className="mr-2 h-4 w-4" />
            New Post
          </Link>
        )}
      </Card>

      {posts && (
        <ContentManagerClient posts={posts} categories={categories} publisherNames={publisherNames} />
      )}

      {comments && (
        <ContentManagerComments comments={comments} categories={categories.docs} />
      )}
    </>
  )
}
