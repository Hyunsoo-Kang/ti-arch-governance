import 'server-only'
import type { serverApi } from '@/shared/lib/api/server'
import { clientNamesOf } from '@/shared/lib/divisions'

type ServerApi = Awaited<ReturnType<typeof serverApi>>

/** 서버 화면의 범위 라벨용: 고객사 범위가 있을 때만 고객사 이름을 불러 부문 이름표에 더한다(053) */
export async function withClientNames(
  api: ServerApi,
  names: Record<string, string>,
  scopes: readonly { kind: string }[],
): Promise<Record<string, string>> {
  if (!scopes.some((s) => s.kind === 'clients')) return names
  const { data } = await api.GET('/api/v1/clients', { params: { query: { includeInactive: true } } })
  return { ...names, ...clientNamesOf(data) }
}
