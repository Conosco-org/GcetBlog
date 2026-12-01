'use client'

import { useEffect } from 'react'
import { Button } from '@frontend/components/ui/button'
import { AlertTriangle } from 'lucide-react'
import type { ErrorInfo } from 'next/error'

export default function Error({
  error,
  retry,
}: ErrorInfo) {
  useEffect(() => {
    console.error('Editor error:', error)
  }, [error])

  return (
    <div className="flex min-h-[400px] flex-col items-center justify-center px-4">
      <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
        <AlertTriangle className="h-8 w-8 text-destructive" />
      </div>
      <h2 className="text-2xl font-bold mb-2">Something went wrong!</h2>
      <p className="text-muted-foreground mb-6 text-center max-w-md">
        {error instanceof globalThis.Error ? error.message : 'An unexpected error occurred in the editor dashboard.'}
      </p>
      <Button type="button" onClick={retry}>Try again</Button>
    </div>
  )
}
