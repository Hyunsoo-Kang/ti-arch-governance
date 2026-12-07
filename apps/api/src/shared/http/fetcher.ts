export interface FetchResponse {
  ok: boolean
  status: number
  json(): Promise<unknown>
}

export interface FetchInit {
  method: string
  headers: Record<string, string>
  body?: string | URLSearchParams
  signal?: AbortSignal
}

// 빌드 환경마다 전역 Response 타입이 달라질 수 있어 필요한 형태만 정의한다
export type Fetcher = (url: string, init: FetchInit) => Promise<FetchResponse>

// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- Vercel 빌드의 타입 검사는 전역 Response에 ok·status가 없는 것으로 봐서 이 변환이 필요하다
export const defaultFetcher: Fetcher = (url, init) => fetch(url, init) as unknown as Promise<FetchResponse>
