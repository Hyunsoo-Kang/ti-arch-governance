export interface FetchResponse {
  ok: boolean
  status: number
  json(): Promise<unknown>
}

export interface FetchInit {
  method: string
  headers: Record<string, string>
  body: string | URLSearchParams
  signal?: AbortSignal
}

// 빌드 환경마다 전역 Response 타입이 달라질 수 있어 필요한 형태만 정의한다
export type Fetcher = (url: string, init: FetchInit) => Promise<FetchResponse>

export const defaultFetcher: Fetcher = (url, init) => fetch(url, init)
