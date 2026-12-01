'use client'

import { useLinkStatus } from 'next/link'
import { LoaderCircle } from 'lucide-react'

export function TabLinkStatus() {
  const { pending } = useLinkStatus()

  return (
    <span role="status" className="ml-1 inline-flex h-4 w-4 shrink-0 items-center justify-center">
      {pending && (
        <>
          <LoaderCircle aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />
          <span className="sr-only">Loading view</span>
        </>
      )}
    </span>
  )
}
