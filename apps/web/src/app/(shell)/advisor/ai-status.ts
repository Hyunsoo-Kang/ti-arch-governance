import 'server-only'
import { serverApi } from '@/shared/lib/api/server'

/** AI 기능을 지금 쓸 수 있는지(설정 켜짐 + 제공자 키, 007 FR-029). 못 읽으면 끈 것으로 본다 */
export async function aiEnabled(): Promise<boolean> {
  const api = await serverApi()
  const { data } = await api.GET('/api/v1/advisor/status')
  return data?.enabled ?? false
}
