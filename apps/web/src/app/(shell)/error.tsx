'use client'

import { ErrorScreen } from '@/shared/ui/error-screen'

/** 셸 안 화면의 오류: 사이드바·상단 바는 그대로 두고 본문만 바꾼다 */
export default function ShellError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return <ErrorScreen error={error} reset={reset} />
}
