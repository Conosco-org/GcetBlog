'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@frontend/components/ui/card'
import { Button } from '@frontend/components/ui/button'

export function ContributorErrorFallback({ retry }: { retry?: () => void }) {
  return (
    <div className="p-8 bg-background min-h-screen">
      <div className="flex items-center justify-center min-h-[400px]">
        <Card className="max-w-md">
          <CardHeader className="text-center">
            <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl">⚠️</span>
            </div>
            <CardTitle className="text-xl">Failed to load dashboard</CardTitle>
            <CardDescription>
              There was an error loading your dashboard data. Please try refreshing the page.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <Button type="button" onClick={retry ?? (() => window.location.reload())}>
              Try again
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
