import { PageSkeleton } from '@frontend/components/base'

export default function Loading() {
  return (
    <>
      <p role="status" className="px-6 pt-6 text-sm font-medium text-muted-foreground">
        Loading Review Queue…
      </p>
      <PageSkeleton showStats statsCount={3} showFilters showTable tableRows={15} tableColumns={5} />
    </>
  )
}
