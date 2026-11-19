'use client'

import { useTranslations } from 'next-intl'
import { ApiError } from '@/shared/lib/api/problem'

export function useProblemMessage() {
  const t = useTranslations('problem')
  const ta = useTranslations('auth')
  return (error: unknown): string => {
    if (!(error instanceof ApiError)) return t('internal')
    if (error.code === 'rate-limited' && error.retryAfterSeconds) {
      return ta('retryAfter', { seconds: error.retryAfterSeconds })
    }
    return t(error.code)
  }
}
