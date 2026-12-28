import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'

const POLL_MS = 3000

export const outlineKey = (projectId: string) => ['project-outline', projectId] as const

const isWriting = (data: Schemas['ProjectOutlineDto'] | undefined) =>
  data?.draft?.status === 'running' || data?.contents.some((c) => c.status === 'running')

/** 목차·원칙·AI 초안. AI가 쓰는 동안만 다시 읽는다 */
export function useOutline(projectId: string, initial: Schemas['ProjectOutlineDto']) {
  return useQuery({
    queryKey: outlineKey(projectId),
    initialData: initial,
    queryFn: () => unwrap(api.GET('/api/v1/projects/{id}/outline', { params: { path: { id: projectId } } })),
    refetchInterval: (query) => (isWriting(query.state.data) ? POLL_MS : false),
  })
}
