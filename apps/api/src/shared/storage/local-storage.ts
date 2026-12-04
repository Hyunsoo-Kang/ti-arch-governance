import { createHmac } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { Inject, Injectable } from '@nestjs/common'
import { APP_CONFIG } from '../config/config.module.js'
import type { AppConfig } from '../config/config.schema.js'
import { sameSecret } from '../crypto/same-secret.js'
import { DomainError } from '../errors/domain-error.js'
import type { ObjectStorage } from './object-storage.js'

const TTL_MS = 10 * 60_000
const KEY = /^[A-Za-z0-9/_-]{1,200}$/

/**
 * 개발·E2E용 파일 시스템 저장소(research R4). 서명 업로드 URL은 개발 전용 업로드 경로를 가리킨다.
 * production에서는 config가 OBJECT_STORAGE=local을 거부한다.
 */
@Injectable()
export class LocalStorage implements ObjectStorage {
  readonly available = true
  private readonly root: string

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {
    this.root = resolve(config.LOCAL_STORAGE_DIR)
  }

  uploadUrl(key: string): Promise<{ url: string; expiresAt: Date }> {
    const expires = Date.now() + TTL_MS
    return Promise.resolve({ url: this.signedUrl(key, expires), expiresAt: new Date(expires) })
  }

  downloadUrl(key: string): Promise<string> {
    return Promise.resolve(this.signedUrl(key, Date.now() + 5 * 60_000))
  }

  async read(key: string, maxBytes?: number): Promise<Uint8Array | null> {
    try {
      const path = this.path(key)
      if (maxBytes === undefined) return new Uint8Array(await readFile(path))
      const chunks: Buffer[] = []
      let size = 0
      for await (const chunk of createReadStream(path, { end: maxBytes }) as AsyncIterable<Buffer>) {
        size += chunk.byteLength
        if (size > maxBytes) throw new DomainError('validation', '저장된 파일의 크기 제한을 초과했습니다')
        chunks.push(chunk)
      }
      return Buffer.concat(chunks, size)
    } catch (error) {
      if (maxBytes !== undefined && (error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
      return null
    }
  }

  async remove(key: string): Promise<void> {
    await rm(this.path(key), { force: true })
  }

  /** 개발 전용 업로드 경로가 부른다 */
  async write(key: string, data: Uint8Array): Promise<void> {
    const path = this.path(key)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, data)
  }

  verify(key: string, expires: number, token: string): boolean {
    if (!KEY.test(key) || !Number.isFinite(expires) || expires < Date.now()) return false
    return sameSecret(this.sign(key, expires), token)
  }

  private signedUrl(key: string, expires: number): string {
    return `/api/v1/advisor/dev-storage/${key}?expires=${expires}&token=${this.sign(key, expires)}`
  }

  private sign(key: string, expires: number): string {
    return createHmac('sha256', this.config.INTERNAL_PROXY_SECRET).update(`${key}:${expires}`).digest('hex')
  }

  private path(key: string): string {
    if (!KEY.test(key) || key.includes('..')) throw new Error('잘못된 저장소 키')
    return join(this.root, key)
  }
}

/** 저장소가 설정되지 않음: 첨부를 받지 않는다 */
export class NoStorage implements ObjectStorage {
  readonly available = false
  uploadUrl(): Promise<never> {
    return Promise.reject(new Error('저장소 없음'))
  }
  downloadUrl(): Promise<never> {
    return Promise.reject(new Error('저장소 없음'))
  }
  read(): Promise<null> {
    return Promise.resolve(null)
  }
  remove(): Promise<void> {
    return Promise.resolve()
  }
}
