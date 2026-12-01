import { createHmac, timingSafeEqual } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { Inject, Injectable } from '@nestjs/common'
import { APP_CONFIG } from '../../../shared/config/config.module.js'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import type { ObjectStorage } from '../application/ports.js'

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
    const token = this.sign(key, expires)
    return Promise.resolve({
      url: `/api/v1/advisor/dev-storage/${key}?expires=${expires}&token=${token}`,
      expiresAt: new Date(expires),
    })
  }

  downloadUrl(key: string): Promise<string> {
    const expires = Date.now() + 5 * 60_000
    return Promise.resolve(
      `/api/v1/advisor/dev-storage/${key}?expires=${expires}&token=${this.sign(key, expires)}`,
    )
  }

  async read(key: string): Promise<Uint8Array | null> {
    try {
      return new Uint8Array(await readFile(this.path(key)))
    } catch {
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
    const expected = Buffer.from(this.sign(key, expires))
    const given = Buffer.from(token)
    return expected.length === given.length && timingSafeEqual(expected, given)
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
