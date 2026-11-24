import type { DivisionCode } from '../../../shared/authz/index.js'
import type { ReviewResult } from '../domain/result.js'

export const REVIEW_STORE = Symbol('REVIEW_STORE')

export interface CycleRow {
  id: string
  systemId: string
  name: string
  startsOn: Date | null
  endsOn: Date | null
  status: 'open' | 'closed'
}

export interface ReviewRow {
  artifactId: string
  systemId: string
  cycleId: string
  gateId: string
  result: ReviewResult | null
  resultAt: Date | null
  nextFindingNo: number
  discardedAt: Date | null
}

export interface SystemRow {
  id: string
  name: string
  active: boolean
  divisionCode: DivisionCode
}

/** 리뷰 영역 행·회차·근거 항목 저장(data-model Review, ReviewCycle, ReviewGroundItem) */
export interface ReviewStore {
  /** 병합을 따라간 최종 시스템과 소속 부문 */
  system(id: string): Promise<SystemRow | null>
  /** 이 시스템과 이 시스템으로 병합된 시스템들의 id */
  systemFamily(id: string): Promise<string[]>
  cycles(systemIds: readonly string[]): Promise<CycleRow[]>
  cycle(id: string): Promise<CycleRow | null>
  cycleNameTaken(systemId: string, name: string, exceptId?: string): Promise<boolean>
  createCycle(input: Omit<CycleRow, 'id' | 'status'> & { createdBy: string }): Promise<CycleRow>
  updateCycle(
    id: string,
    patch: Partial<Pick<CycleRow, 'name' | 'startsOn' | 'endsOn' | 'status'>>,
  ): Promise<CycleRow>
  create(row: Pick<ReviewRow, 'artifactId' | 'systemId' | 'cycleId' | 'gateId'>): Promise<void>
  review(artifactId: string): Promise<ReviewRow | null>
  /** 같은 회차·게이트의 폐기되지 않은 리뷰 코드 */
  existing(cycleId: string, gateId: string): Promise<string | null>
  /** 회차에서 통과·조건부 통과된 게이트 */
  passedGates(cycleId: string): Promise<Set<string>>
  setResult(artifactId: string, result: ReviewResult, at: Date): Promise<void>
  discard(artifactId: string, at: Date): Promise<void>
  takeFindingNo(artifactId: string): Promise<number>
  replaceGroundItems(
    versionId: string,
    rows: readonly { referenceId: string; itemNo: number }[],
  ): Promise<void>
  groundItems(
    versionIds: readonly string[],
  ): Promise<{ versionId: string; referenceId: string; itemNo: number }[]>
}
