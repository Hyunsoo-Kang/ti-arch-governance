import type { Logger } from '@nestjs/common'
import { DomainError } from './domain-error.js'

/**
 * 없거나 볼 수 없는 대상만 null로 바꾼다. 그 밖의 오류(DB 장애·버그)는 그대로 던진다 —
 * `.catch(() => null)`은 장애를 "없음"으로 바꿔 잘못된 검증 오류나 빠진 데이터로 이어진다.
 */
export async function orNullIfMissing<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise
  } catch (error) {
    if (error instanceof DomainError && (error.code === 'not-found' || error.code === 'forbidden'))
      return null
    throw error
  }
}

/** 실패해도 본 흐름을 막지 않는 부가 기능(판정·근거 보강 등). 실패는 남기고 null로 간다 */
export async function optional<T>(promise: Promise<T>, logger: Logger, what: string): Promise<T | null> {
  try {
    return await promise
  } catch (error) {
    logger.warn(`${what} 실패: ${error instanceof Error ? error.message : String(error)}`)
    return null
  }
}
