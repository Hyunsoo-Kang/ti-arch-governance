import type { ItemRule } from '../domain/answers.js'
import type { CmpBody } from '../domain/cmp-body.js'
import { scoreOfBody } from '../domain/score.js'
import type { AssessmentRepository } from '../infrastructure/prisma-assessment.repository.js'

type VersionMeta = NonNullable<Awaited<ReturnType<AssessmentRepository['version']>>>

/** 승인된 버전은 저장한 점수를, 아니면 본문으로 계산한 미리보기 점수를 보여 준다 */
export function scoreView(
  meta: VersionMeta,
  body: CmpBody,
  rule: (key: string) => ItemRule,
  passThreshold: number,
) {
  const computed = scoreOfBody(body, rule, passThreshold)
  const score = meta.approvedAt
    ? { rate: meta.rate, grade: meta.grade, counts: meta.counts ?? computed.counts }
    : computed
  return { ...score, passThreshold }
}
