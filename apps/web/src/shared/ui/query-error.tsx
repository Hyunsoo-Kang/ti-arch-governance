'use client'

import { RotateCcw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from './button'
import { EmptyState } from './empty-state'

/** useQuery 결과 중 실패 표시에 필요한 부분. 쿼리 객체를 그대로 넘기면 된다 */
export interface FailedQuery {
  isError: boolean
  error: unknown
  isFetching: boolean
  refetch: () => Promise<unknown>
}

/**
 * 조회가 실패했을 때 빈 목록·옛 값 대신 보여 준다: 문제 메시지와 다시 불러오기.
 * 실패가 아니면 아무것도 그리지 않으므로, 호출처는 `query.isError ? <QueryError …/> : 본문`으로
 * 본문 자리에 둔다(빈 목록과 실패가 같은 모양으로 보이지 않게).
 */
export function QueryError({
  query,
  compact = false,
  className,
}: {
  query: FailedQuery
  /** 피커·드롭다운·곁 패널처럼 좁은 자리 */
  compact?: boolean
  className?: string
}) {
  const t = useTranslations('queryError')
  const problem = useProblemMessage()
  if (!query.isError) return null
  return (
    // 넓은 자리에서는 빈 상태처럼 상자 높이를 채워 가운데에 놓는다
    <div role="alert" className={cn(!compact && 'flex flex-1 flex-col', className)}>
      <EmptyState
        variant="error"
        compact={compact}
        title={t('title')}
        hint={problem(query.error)}
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            <RotateCcw aria-hidden className="size-4" />
            {t('retry')}
          </Button>
        }
      />
    </div>
  )
}
