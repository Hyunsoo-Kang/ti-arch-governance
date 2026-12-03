'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { CONTEXT_STALE_MS, CONVERSATION_PAGE } from './limits'

type ContextInput = Schemas['ChatContextInputDto']

export const chatKeys = {
  conversations: () => ['chat-conversations'] as const,
  context: (hereKey: string | null) => ['chat-context', hereKey] as const,
}

export function useConversations() {
  return useQuery({
    queryKey: chatKeys.conversations(),
    queryFn: () =>
      unwrap(api.GET('/api/v1/chat/conversations', { params: { query: { limit: CONVERSATION_PAGE } } })),
  })
}

export function useInvalidateConversations() {
  const client = useQueryClient()
  return () => client.invalidateQueries({ queryKey: chatKeys.conversations() })
}

export function useArchiveConversation() {
  const invalidate = useInvalidateConversations()
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.POST('/api/v1/chat/conversations/{id}/archive', { params: { path: { id } } })),
    onSuccess: invalidate,
  })
}

export const fetchContextChip = (query: ContextInput) =>
  unwrap(api.GET('/api/v1/chat/context', { params: { query } }))

/** 보고 있는 화면의 맥락 칩. 창이 열렸을 때만 묻는다 */
export function useHereContext(here: ContextInput | null, enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.context(here ? `${here.kind}:${here.ref}` : null),
    enabled: enabled && here !== null,
    retry: false,
    staleTime: CONTEXT_STALE_MS,
    queryFn: () => fetchContextChip(here ?? { kind: 'artifact', ref: '' }),
  })
}
