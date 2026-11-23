'use client'

import { Pagination } from './pagination'

/**
 * 목록 아래 줄: 왼쪽 "총 N건 1–8", 오른쪽 번호 페이지. 모든 목록이 같은 모양을 쓴다.
 * 자리를 항상 잡아 둔다(이 줄이 생겼다 없어지면 표 높이가 바뀌어 행 수를 다시 계산하며 깜빡인다).
 */
export function ListFooter({
  total,
  totalLabel,
  rangeLabel,
  page,
  pageCount,
  onChange,
}: {
  /** 아직 모르면 null(왼쪽 글자를 비운다) */
  total: number | null
  totalLabel: string
  rangeLabel: string
  page: number
  pageCount: number
  onChange: (page: number) => void
}) {
  return (
    <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <p className="text-sm text-muted" aria-live="polite">
        {total === null ? null : (
          <>
            <span className="font-bold text-foreground">{totalLabel}</span>
            {total > 0 ? <span className="ml-2 tabular-nums">{rangeLabel}</span> : null}
          </>
        )}
      </p>
      <Pagination page={page} pageCount={pageCount} onChange={onChange} />
    </div>
  )
}
