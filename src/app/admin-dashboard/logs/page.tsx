import { readActivityLogs } from '@backend/lib/read-activity-logs'
import { PageHeader } from '@frontend/components/base/PageHeader'
import { LogsClient } from '@frontend/features/admin/components/logs-client'

export const dynamic = 'force-dynamic'
export const revalidate = 0

const PAGE_SIZE = 20

interface PageProps {
  searchParams: Promise<{ q?: string; page?: string; action?: string }>
}

export default async function AdminLogsPage({ searchParams }: PageProps) {
  const logs = await readActivityLogs({ ...await searchParams, limit: PAGE_SIZE, adminOnly: true })

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Activity Logs"
        description="Track all editorial and admin actions across the platform"
      />

      <LogsClient {...logs} />
    </div>
  )
}
