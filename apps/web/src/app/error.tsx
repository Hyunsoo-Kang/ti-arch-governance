'use client'

import { ErrorScreen } from '@/shared/ui/error-screen'

/** 셸 레이아웃까지 실패한 경우(예: API 서버가 꺼져 사용자 정보를 못 읽음) */
export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return <ErrorScreen error={error} reset={reset} fullHeight />
}
