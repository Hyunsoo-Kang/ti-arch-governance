'use client'

import { queryOptions, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'

/** 하루 한 번 바뀌는 묶음이라 오래 둔다. 고르는 건 화면이 열릴 때마다 새로 */
const STALE_MS = 30 * 60 * 1000

export const aiSamplesQuery = queryOptions({
  queryKey: ['ai-samples'] as const,
  queryFn: () => unwrap(api.GET('/api/v1/advisor/samples')),
  staleTime: STALE_MS,
  retry: false,
})

/** 047 AI 예시 문장. 실패하거나 아직 없으면 undefined — 화면은 고정 예시를 쓴다 */
export function useAiSamples() {
  return useQuery(aiSamplesQuery).data
}

/** 화면이 열릴 때마다 한 번 정하는 씨앗(이 화면 안에서는 같은 예시가 유지된다) */
export function useSampleSeed(): number {
  const [seed] = useState(() => Math.random())
  return seed
}
