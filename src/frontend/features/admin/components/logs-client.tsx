'use client'

import { Badge } from '@frontend/components/ui/badge'
import { SearchInput } from '@frontend/components/base/SearchInput'
import { FilterBar } from '@frontend/components/base/FilterBar'
import { DataTable, type Column } from '@frontend/components/base/DataTable'
import { Activity, CheckCircle, XCircle, Edit, Upload, MessageSquare, User, LayoutTemplate } from 'lucide-react'
import type { ActivityLogEntry } from '@backend/lib/read-activity-logs'
import { activityActions } from '@shared/lib/activity-actions'

interface LogsClientProps {
  logs: ActivityLogEntry[]
  totalPages: number
  currentPage: number
  totalItems: number
  pageSize: number
  query: string
  actionFilter: string
}

const actionLabels = new Map(activityActions.map(({ value, label }) => [value, label]))

function getActivityIcon(action: string) {
  if (action.startsWith('template_'))
    return <LayoutTemplate className="w-4 h-4 text-indigo-500 flex-shrink-0" />
  if (action.startsWith('approve_') || action.startsWith('publish_'))
    return <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
  if (action.startsWith('reject_') || action.startsWith('delete_') || action.endsWith('_deleted'))
    return <XCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
  if (action.startsWith('update_') || action.endsWith('_updated'))
    return <Edit className="w-4 h-4 text-blue-500 flex-shrink-0" />
  if (action.startsWith('create_') || action.endsWith('_created'))
    return <Upload className="w-4 h-4 text-purple-500 flex-shrink-0" />
  if (action.includes('comment'))
    return <MessageSquare className="w-4 h-4 text-orange-500 flex-shrink-0" />
  return <User className="w-4 h-4 text-muted-foreground flex-shrink-0" />
}

const columns: Column<ActivityLogEntry>[] = [
  {
    key: 'user',
    header: 'User',
    render: (log) => {
      return (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-br from-blue-400 to-purple-500 rounded-full flex items-center justify-center text-white text-xs font-semibold flex-shrink-0">
            {log.actorName.charAt(0).toUpperCase()}
          </div>
          <span className="font-medium text-sm">{log.actorName}</span>
        </div>
      )
    },
  },
  {
    key: 'action',
    header: 'Action',
    render: (log) => (
      <div className="flex items-center gap-2">
        {getActivityIcon(log.action)}
        <Badge variant="outline" className="text-xs">
          {actionLabels.get(log.action) ?? log.action}
        </Badge>
      </div>
    ),
  },
  {
    key: 'resource',
    header: 'Resource',
    render: (log) => {
      const resourceType = log.resourceType
        ? log.resourceType.charAt(0).toUpperCase() + log.resourceType.slice(1)
        : 'Unknown'
      return (
        <div className="flex flex-col">
          <span className="text-sm font-medium">{resourceType}</span>
          <span className="text-xs text-muted-foreground break-words" title={log.resourceId}>
            {log.details || log.resourceId}
          </span>
        </div>
      )
    },
  },
  {
    key: 'date',
    header: 'Date',
    render: (log) => (
      <span className="text-sm text-muted-foreground">
        {new Date(log.timestamp || log.createdAt).toLocaleString()}
      </span>
    ),
  },
]

export function LogsClient({
  logs,
  totalPages,
  currentPage,
  totalItems,
  pageSize,
  query,
  actionFilter,
}: LogsClientProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <SearchInput
          placeholder="Search logs..."
          defaultValue={query}
          paramName="q"
          className="flex-1 max-w-md"
        />
        <FilterBar
          filters={[
            {
              paramName: 'action',
              label: 'Action',
              options: [
                { label: 'All Actions', value: '' },
                ...activityActions,
              ],
            },
          ]}
        />
      </div>

      <DataTable
        columns={columns}
        data={logs}
        totalPages={totalPages}
        currentPage={currentPage}
        totalItems={totalItems}
        pageSize={pageSize}
        getRowKey={(log) => log.id}
        mobileRender={(log) => (
          <div className="rounded-lg border bg-card p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              {columns[0].render(log)}
              {columns[3].render(log)}
            </div>
            {columns[1].render(log)}
            {columns[2].render(log)}
          </div>
        )}
        emptyState={{
          icon: Activity,
          title: 'No activity logs found',
          description: query || actionFilter
            ? 'Try adjusting your search or filters'
            : 'Activity will appear here as actions are performed',
        }}
      />
    </div>
  )
}
