import { DomainError } from '../errors/domain-error.js'
import type { FetchResponse } from '../http/fetcher.js'
import type { ObjectStorage } from './object-storage.js'

/** shared/http/fetcher와 같은 이유: Vercel 빌드의 타입 검사는 전역 Response에 ok·status 등이 없는 것으로 본다 */
type StorageResponse = FetchResponse & {
  arrayBuffer(): Promise<ArrayBuffer>
  body: AsyncIterable<Uint8Array> | null
}
const send = (
  url: string,
  init: { method?: string; headers: Record<string, string>; body?: string; signal?: AbortSignal },
) => fetch(url, init) as unknown as Promise<StorageResponse>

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
    private readonly bucket = BUCKET,
  ) {
    this.base = `${url.replace(/\/$/, '')}/storage/v1`
  }

  async uploadUrl(key: string): Promise<{ url: string; expiresAt: Date }> {
    const body = await this.call<{ url: string }>('POST', `/object/upload/sign/${this.bucket}/${key}`, {})
    return { url: `${this.base}${body.url}`, expiresAt: new Date(Date.now() + 2 * 3_600_000) }
  }

  async downloadUrl(key: string, fileName: string): Promise<string> {
    const body = await this.call<{ signedURL: string }>('POST', `/object/sign/${this.bucket}/${key}`, {
      expiresIn: 300,
    })
    return `${this.base}${body.signedURL}&download=${encodeURIComponent(fileName)}`
  }

  async read(key: string, maxBytes?: number): Promise<Uint8Array | null> {
    const res = await send(`${this.base}/object/authenticated/${this.bucket}/${key}`, {
      headers: this.headers(),
      ...(maxBytes === undefined ? {} : { signal: AbortSignal.timeout(5000) }),
    })
    if (res.status === 404 || res.status === 400) return null
    if (!res.ok) throw new Error(`저장소 읽기 실패 ${res.status}`)
    if (maxBytes === undefined) return new Uint8Array(await res.arrayBuffer())
    const chunks: Uint8Array[] = []
    let size = 0
    for await (const chunk of res.body ?? []) {
      size += chunk.byteLength
      if (size > maxBytes) throw new DomainError('validation', '저장된 파일의 크기 제한을 초과했습니다')
      chunks.push(chunk)
    }
    return Buffer.concat(chunks, size)
  }

  async remove(key: string, signal?: AbortSignal): Promise<void> {
    await this.call('DELETE', `/object/${this.bucket}`, { prefixes: [key] }, signal)
  }

  private headers(): Record<string, string> {
    return { Authorization: `Bearer ${this.serviceKey}`, apikey: this.serviceKey }
  }

  private async call<T>(method: string, path: string, body: unknown, signal?: AbortSignal): Promise<T> {
    const res = await send(`${this.base}${path}`, {
      method,
      headers: { ...this.headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      ...(signal ? { signal } : {}),
    })
    if (!res.ok) throw new Error(`저장소 오류 ${res.status}`)
    return (await res.json()) as T
  }
}
