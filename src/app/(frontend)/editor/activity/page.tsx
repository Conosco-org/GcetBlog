import { readActivityLogs } from '@backend/lib/read-activity-logs'
import { PageHeader } from '@frontend/components/base/PageHeader'
import { LogsClient } from '@frontend/features/admin/components/logs-client'

export const dynamic = 'force-dynamic'

interface PageProps {
  searchParams: Promise<{ q?: string; page?: string; limit?: string; action?: string }>
}

export default async function ActivityLogsPage({ searchParams }: PageProps) {
  const params = await searchParams
  const limit = Math.max(10, Math.min(100, parseInt(params.limit || '', 10) || 10))
  const logs = await readActivityLogs({ ...params, limit })

  return (
    <div className="p-8 min-h-screen">
      <PageHeader
        title="Activity Logs"
        description="Track all editorial actions and changes"
      />

      <div className="mt-6">
        <LogsClient {...logs} />
      </div>
    </div>
  )
}
