'use client'

import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { kstToday } from '@/shared/lib/datetime'

/** 한국 시간 기준 오늘에서 `offset`일 전 날짜(YYYY-MM-DD) */
export const kstDay = (offset: number) => kstToday(new Date(Date.now() - offset * 86_400_000))

/** 0~1 비율을 반올림한 백분율 정수로. 값이 없으면 null */
export const percent = (v: number | null | undefined) =>
  v === null || v === undefined ? null : Math.round(v * 100)

export const percentText = (v: number | null) => (v === null ? '—' : `${v}%`)

/** 품질 지표(`/api/v1/admin/ai/metrics`). 같은 기간은 설정·현황 탭이 캐시를 나눠 쓴다 */
export function useAiMetrics(from: string, to: string) {
  const query = { from, to }
  return useQuery({
    queryKey: ['advisor-metrics', query],
    queryFn: () => unwrap(api.GET('/api/v1/admin/ai/metrics', { params: { query } })),
  })
}
