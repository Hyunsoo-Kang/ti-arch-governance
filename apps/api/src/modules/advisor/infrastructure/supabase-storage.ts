import type { FetchResponse } from '../../../shared/http/fetcher.js'
import type { ObjectStorage } from '../application/ports.js'

/** shared/http/fetcher와 같은 이유: Vercel 빌드의 타입 검사는 전역 Response에 ok·status 등이 없는 것으로 본다 */
type StorageResponse = FetchResponse & { arrayBuffer(): Promise<ArrayBuffer> }
const send = (url: string, init: { method?: string; headers: Record<string, string>; body?: string }) =>
  fetch(url, init) as unknown as Promise<StorageResponse>

const BUCKET = 'advisor-attachments'

/**
 * Supabase Storage 비공개 버킷(research R4, ADR-0024). REST를 fetch로 부르고 SDK는 쓰지 않는다.
 * 브라우저는 서명 업로드 URL로 직접 올리고(헌장: 함수 본문 4.5MB 제한), 서버는 서비스 키로 읽는다.
 */
export class SupabaseStorage implements ObjectStorage {
  readonly available = true
  private readonly base: string

  constructor(
    url: string,
    private readonly serviceKey: string,
  ) {
    this.base = `${url.replace(/\/$/, '')}/storage/v1`
  }

  async uploadUrl(key: string): Promise<{ url: string; expiresAt: Date }> {
    const body = await this.call<{ url: string }>('POST', `/object/upload/sign/${BUCKET}/${key}`, {})
    return { url: `${this.base}${body.url}`, expiresAt: new Date(Date.now() + 2 * 3_600_000) }
  }

  async downloadUrl(key: string, fileName: string): Promise<string> {
    const body = await this.call<{ signedURL: string }>('POST', `/object/sign/${BUCKET}/${key}`, {
      expiresIn: 300,
    })
    return `${this.base}${body.signedURL}&download=${encodeURIComponent(fileName)}`
  }

  async read(key: string): Promise<Uint8Array | null> {
    const res = await send(`${this.base}/object/authenticated/${BUCKET}/${key}`, { headers: this.headers() })
    if (res.status === 404 || res.status === 400) return null
    if (!res.ok) throw new Error(`저장소 읽기 실패 ${res.status}`)
    return new Uint8Array(await res.arrayBuffer())
  }

  async remove(key: string): Promise<void> {
    await this.call('DELETE', `/object/${BUCKET}`, { prefixes: [key] })
  }

  private headers(): Record<string, string> {
    return { Authorization: `Bearer ${this.serviceKey}`, apikey: this.serviceKey }
  }

  private async call<T>(method: string, path: string, body: unknown): Promise<T> {
    const res = await send(`${this.base}${path}`, {
      method,
      headers: { ...this.headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!res.ok) throw new Error(`저장소 오류 ${res.status}`)
    return (await res.json()) as T
  }
}
