/** 오류 화면이 원인을 가르는 데 쓰는 API 상태. 'up'이면 API·DB는 멀쩡하고 화면 자체의 오류다 */
export type ServerHealth = 'up' | 'api-down' | 'db-down'

export const HEALTH_PATH = '/api/v1/health'

/** `/api/v1/health` 응답을 해석한다. 응답이 없거나(연결 실패) API가 아닌 곳의 오류(프록시 5xx)면 API가 꺼진 것 */
export function healthOf(response: { ok: boolean; body: unknown } | null): ServerHealth {
  if (!response) return 'api-down'
  if (response.ok) return 'up'
  const body = response.body as { database?: unknown } | null
  return body && body.database === 'down' ? 'db-down' : 'api-down'
}

/** 브라우저에서 API 상태를 직접 확인한다. 서버 렌더 오류는 운영에서 메시지가 가려져 원인을 알 수 없으므로 */
export async function probeHealth(signal?: AbortSignal): Promise<ServerHealth> {
  try {
    const res = await fetch(HEALTH_PATH, { cache: 'no-store', ...(signal ? { signal } : {}) })
    const body: unknown = await res.json().catch(() => null)
    return healthOf({ ok: res.ok, body })
  } catch {
    return 'api-down'
  }
}
