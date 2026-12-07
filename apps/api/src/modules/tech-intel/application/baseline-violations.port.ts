import type { Finding } from '../domain/digest.js'

export type BaselineFinding = Extract<Finding, { kind: 'baseline' }>

/**
 * 시스템에 깔린 버전 중 기준선이 막는 것(045). 기준선·시스템 구성은 다른 모듈이라 그쪽이 이 자리를 채운다(전역 제공).
 * 없으면 기술 동향 배치는 기준선 위반 없이 돈다
 */
export abstract class BaselineViolationSource {
  abstract findings(): Promise<BaselineFinding[]>
}
