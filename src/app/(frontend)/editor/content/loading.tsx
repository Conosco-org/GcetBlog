import { PageSkeleton } from '@frontend/components/base'

export default function Loading() {
  return (
    <>
      <p role="status" className="px-6 pt-6 text-sm font-medium text-muted-foreground">
        Loading Content Manager…
      </p>
      <PageSkeleton showFilters showTable tableRows={10} tableColumns={5} />
    </>
  )
}
