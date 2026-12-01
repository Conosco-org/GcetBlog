'use client'

import { ContributorErrorFallback } from '@frontend/features/contributor/components/contributor-error-fallback'
import type { ErrorInfo } from 'next/error'

export default function ContributorError({ unstable_retry: retry }: ErrorInfo) {
  return <ContributorErrorFallback retry={retry} />
}
