'use client'

import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { TabLinkStatus } from '@frontend/components/base/TabLinkStatus'
import { Card } from '@/frontend/components/ui/card'
import { QueueTableClient } from './QueueTableClient'
import { CommentModerationView } from './CommentModerationView'
import { QueueArchiveView } from './QueueArchiveView'
import type { Post, Comment, ArchivedPost, ArchivedComment } from '@/shared/types/payload-types'
import type { ArchiveConfigView } from './ArchiveSettingsPanel'

interface QueueTabsProps {
  activeTab: string
  pendingPostsCount: number
  pendingCommentsCount: number
  archivedItemsCount: number
  posts: {
    docs: Post[]
    totalDocs: number
    totalPages: number
    page?: number
    limit?: number
    hasPrevPage?: boolean
    hasNextPage?: boolean
  }
  pendingComments: {
    docs: Comment[]
    totalDocs: number
    totalPages: number
    page?: number
    limit?: number
    hasPrevPage?: boolean
    hasNextPage?: boolean
  }
  archivedPosts: ArchivePageResult<ArchivedPost>
  archivedComments: ArchivePageResult<ArchivedComment>
  archiveConfig: ArchiveConfigView
  isAdmin: boolean
  query: string
}

interface ArchivePageResult<T> {
  docs: T[]
  totalDocs: number
  totalPages: number
  page?: number
  limit?: number
  hasPrevPage?: boolean
  hasNextPage?: boolean
}

export function QueueTabs({
  activeTab,
  pendingPostsCount,
  pendingCommentsCount,
  archivedItemsCount,
  posts,
  pendingComments,
  archivedPosts,
  archivedComments,
  archiveConfig,
  isAdmin,
  query,
}: QueueTabsProps) {
  const searchParams = useSearchParams()

  const tabHref = (tab: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('tab', tab)
    // Reset to page 1 when switching tabs
    params.delete('page')
    return `/editor/queue?${params.toString()}`
  }

  const views = [
    { tab: 'posts', label: 'Post Approvals', count: pendingPostsCount },
    { tab: 'comments', label: 'Comment Moderation', count: pendingCommentsCount },
    { tab: 'archive', label: 'Archive', count: archivedItemsCount },
  ]

  return (
    <>
      {/* Tabs Navigation */}
      <Card className="mb-6">
        <div className="border-b">
          <nav aria-label="Review queue views" className="flex flex-wrap">
            {views.map(({ tab, label, count }) => (
              <Link
                key={tab}
                href={tabHref(tab)}
                aria-current={activeTab === tab ? 'page' : undefined}
                className={`inline-flex items-center border-b-2 px-3 py-3 text-sm font-medium transition-colors sm:px-5 ${
                  activeTab === tab
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:border-muted-foreground hover:text-foreground'
                }`}
              >
                {label} ({count})
                <TabLinkStatus />
              </Link>
            ))}
            <button
              className="px-6 py-4 text-sm font-medium text-muted-foreground/50 cursor-not-allowed"
              disabled
              title="Coming soon"
            >
              Publishing Schedule (0)
            </button>
          </nav>
        </div>
      </Card>

      {/* Tab Content */}
      {activeTab === 'posts' && (
        <QueueTableClient
          posts={posts}
          query={query}
        />
      )}

      {activeTab === 'comments' && (
        <CommentModerationView
          pendingComments={pendingComments}
        />
      )}

      {activeTab === 'archive' && (
        <QueueArchiveView
          archivedPosts={archivedPosts}
          archivedComments={archivedComments}
          config={archiveConfig}
          isAdmin={isAdmin}
        />
      )}
    </>
  )
}
