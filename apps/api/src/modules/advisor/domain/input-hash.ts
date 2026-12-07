import { createHash } from 'node:crypto'
import type { RequestKind } from './request.js'

/** 중복 판정 입력(research R11): 가린 요구사항·첨부 지문·범위·대상만. 순서는 결과에 영향이 없다 */
export interface HashInput {
  kind: RequestKind
  requirement: string
  attachments: { sha256: string; sendMode: string }[]
  divisionCode: string | null
  projectKey: string | null
  systemId: string | null
  areas: string[]
  target: string | null
  /** 047 — 없으면(초안 점검) 007 해시와 같다 */
  stage?: string
  systemIds?: string[]
  basedOnId?: string | null
}

export function inputHash(input: HashInput): string {
  const canonical = JSON.stringify([
    input.kind,
    input.requirement.trim(),
    input.attachments.map((a) => `${a.sha256}:${a.sendMode}`).sort(),
    input.divisionCode,
    input.projectKey,
    input.systemId,
    [...input.areas].sort(),
    input.target,
    // 047 값은 있을 때만 붙인다: 기존 RFP 요청과 해시가 같아야 진행 중 중복 판정이 이어진다
    ...(input.stage && input.stage !== 'rfp' ? [input.stage] : []),
    ...(input.systemIds?.length ? [[...input.systemIds].sort()] : []),
    ...(input.basedOnId ? [input.basedOnId] : []),
  ])
  return createHash('sha256').update(canonical).digest('hex')
}
