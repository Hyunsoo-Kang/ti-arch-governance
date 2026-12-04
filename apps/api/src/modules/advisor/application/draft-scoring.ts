import { readList } from '../../../shared/json/stored.js'
import { Inject, Injectable, Logger } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import { AdrViews, type GroundView, parseAdrBody } from '../../decisions/index.js'
import { SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import { JudgeGate } from './judge-gate.js'
import { type JudgeAnswer, type JudgeQuestion, normalizedScore } from './judge.js'
import { SCORE_LOW_CONFIDENCE } from './judge-thresholds.js'

/** ADR 초안 점검 기준표(011 US3). 단계는 낮은 것부터, 정도를 나타내는 낱말이 아니라 구체적인 상황으로 적는다 */
export const DRAFT_RUBRIC = [
  {
    key: 'context',
    weight: 1,
    instructions: 'ADR의 배경(context)이 어떤 문제를 왜 지금 결정해야 하는지 얼마나 설명하는가?',
    criteria: [
      '배경이 비어 있거나 제목을 되풀이할 뿐이라 어떤 문제를 푸는지 알 수 없다',
      '풀려는 문제는 적었지만 현재 상황·제약이나 왜 지금 결정해야 하는지는 없다',
      '문제와 함께 현재 상황·제약(규모, 일정, 기존 시스템 등) 일부가 적혀 있다',
      '문제, 현재 상황, 제약, 서로 부딪히는 요구가 구체적으로 적혀 있어 처음 읽는 사람도 결정이 왜 필요한지 안다',
    ],
  },
  {
    key: 'drivers',
    weight: 1,
    instructions: '결정 동인(drivers)이 대안을 가를 수 있을 만큼 분명한가?',
    criteria: [
      '결정 동인이 하나도 없다',
      "동인이 '성능', '안정성'처럼 한 낱말뿐이라 대안을 가를 수 없다",
      '동인 일부는 수치·조건으로 구체적이지만 나머지는 막연하다',
      '동인마다 확인할 수 있는 조건(수치, 기한, 제약)으로 적혀 있어 대안을 그 기준으로 비교할 수 있다',
    ],
  },
  {
    key: 'options',
    weight: 1.5,
    instructions: '고려한 대안(options)을 얼마나 깊이 비교했는가?',
    criteria: [
      '대안이 없거나 하나뿐이다',
      '대안이 둘 이상이지만 이름만 있고 장단점이 없다',
      '대안이 둘 이상이고 장단점이 있으나 한 대안만 자세하거나 실제로 고를 리 없는 들러리 대안이 섞여 있다',
      '실제로 고를 만한 대안이 둘 이상이고, 대안마다 장점과 단점이 결정 동인에 비추어 구체적으로 적혀 있다',
    ],
  },
  {
    key: 'rationale',
    weight: 1.5,
    instructions: '고른 대안이 결정 동인을 어떻게 만족하는지 결정 근거(decision.rationale)가 설명하는가?',
    criteria: [
      '고른 대안이 없거나 고른 이유가 없다',
      "이유가 '가장 좋아서', '많이 써서'처럼 일반론이다",
      '이유가 있지만 결정 동인 일부만 다루거나 다른 대안을 버린 이유가 없다',
      '고른 대안이 각 결정 동인을 어떻게 만족하는지와 다른 대안을 버린 이유를 함께 설명한다',
    ],
  },
  {
    key: 'consequences',
    weight: 1,
    instructions: '결정의 결과(좋은 결과·나쁜 결과)와 위험을 얼마나 서술했는가?',
    criteria: [
      '결과와 위험이 비어 있다',
      '좋은 결과만 있고 나쁜 결과나 위험이 없다',
      '좋은 결과, 나쁜 결과, 위험이 있지만 위험을 어떻게 줄일지는 없다',
      '좋은 결과, 나쁜 결과, 위험이 구체적이고 위험마다 완화책이나 감시 방법이 적혀 있다',
    ],
  },
  {
    key: 'grounds',
    weight: 1,
    instructions: '결정이 아키텍처 원칙·기준선 항목(grounds)을 근거로 인용하고 본문과 연결하는가?',
    criteria: [
      '인용한 원칙·기준선 근거가 없다',
      '근거를 인용했지만 결정 내용과 관련이 약하다',
      '관련된 원칙이나 기준선 항목을 인용했지만 본문에서 그 근거를 어떻게 따르는지 연결하지 않는다',
      '관련 원칙·기준선 항목을 인용하고 결정 동인·근거에서 그 근거를 따르는 방식을 설명한다',
    ],
  },
] as const satisfies readonly {
  key: string
  weight: number
  instructions: string
  criteria: readonly string[]
}[]

export type DraftDimensionKey = (typeof DRAFT_RUBRIC)[number]['key']
export const CONFLICT_QUESTION = 'baselineConflict'

export interface DraftDimension {
  key: DraftDimensionKey
  /** 0~1 */
  score: number
  confidence: number
  /** 가장 가까운 단계(0부터) */
  level: number
  levels: number
  /** 그 단계의 기준표 서술 */
  explanation: string
  uncertain: boolean
}

export interface DraftBoard {
  overall: number
  dimensions: DraftDimension[]
  /** 기준선 충돌 확률. 묻지 않았으면 null */
  conflict: number | null
}

/** 판정 답을 항목별 점수와 가중 평균으로 바꾼다. 답이 빠진 항목은 빼고 평균한다. 하나도 없으면 null */
export function draftBoard(answers: Record<string, JudgeAnswer>): DraftBoard | null {
  const dimensions: DraftDimension[] = []
  let weighted = 0
  let weights = 0
  for (const rubric of DRAFT_RUBRIC) {
    const answer = answers[rubric.key]
    const levels = rubric.criteria.length
    const score = normalizedScore(answer, levels)
    if (score === null || answer?.type !== 'score') continue
    const level = Math.min(levels - 1, Math.max(0, Math.round(answer.score)))
    dimensions.push({
      key: rubric.key,
      score,
      confidence: answer.confidence,
      level,
      levels,
      explanation: rubric.criteria[level] ?? '',
      uncertain: answer.confidence < SCORE_LOW_CONFIDENCE,
    })
    weighted += score * rubric.weight
    weights += rubric.weight
  }
  if (dimensions.length === 0) return null
  const conflict = answers[CONFLICT_QUESTION]
  return {
    overall: weighted / weights,
    dimensions,
    conflict: conflict?.type === 'noul' ? conflict.noul : null,
  }
}

const LEVEL_KO: Record<string, string> = {
  standard: '표준',
  allowed: '허용',
  assess: '검토 중',
  sunset: '퇴출 예정',
  prohibited: '금지',
}
const TEXT_MAX = 4_000
const SHORT_MAX = 1_500
const clip = (text: string, max = TEXT_MAX) => (text.length > max ? `${text.slice(0, max)}…` : text)

/** 판정 상태: 초안 필드만(모델에 보이는 이름은 그대로 의미가 통하게) */
export function draftState(
  title: string,
  body: ReturnType<typeof parseAdrBody>,
  grounds: readonly GroundView[],
): unknown {
  const chosen = body.decision ? body.options.find((o) => o.no === body.decision?.optionNo) : undefined
  return {
    title,
    context: clip(body.context),
    drivers: body.drivers,
    options: body.options.map((o) => ({
      name: o.name,
      description: clip(o.description, SHORT_MAX),
      pros: o.pros,
      cons: o.cons,
    })),
    decision: body.decision
      ? { chosenOption: chosen?.name ?? null, rationale: clip(body.decision.rationale) }
      : null,
    consequences: body.consequences,
    grounds: grounds.map((g) =>
      g.kind === 'baseline-item'
        ? {
            kind: '기준선 항목',
            citation: g.citation,
            baseline: g.name,
            technology: g.technology,
            adoptionLevel: g.level ? (LEVEL_KO[g.level] ?? g.level) : null,
          }
        : { kind: '아키텍처 원칙', citation: g.citation, principle: g.name },
    ),
  }
}

export function draftQuestions(withBaseline: boolean): Record<string, JudgeQuestion> {
  const questions: Record<string, JudgeQuestion> = {}
  for (const r of DRAFT_RUBRIC)
    questions[r.key] = { type: 'score', instructions: r.instructions, criteria: [...r.criteria] }
  if (withBaseline)
    questions[CONFLICT_QUESTION] = {
      type: 'noul',
      instructions:
        '결정(고른 대안·사용 기술)이 인용한 기준선 항목의 채택 수준(금지·퇴출 예정 등)과 충돌하는가?',
      criteria: {
        true: '고른 대안이 인용한 기준선에서 금지·퇴출 예정인 기술을 새로 쓰거나 늘린다',
        false: '고른 대안이 인용한 기준선 항목의 채택 수준과 맞거나 기준선 기술과 관계없다',
      },
    }
  return questions
}

/**
 * ADR 초안 점검의 기준표 점수(011 US3). 자유 서술 지적과 따로, 판정이 가능할 때만 한 번에 묻고 저장한다.
 * 판정이 꺼졌거나 실패하면 아무것도 남기지 않는다(점검은 그대로 끝난다, FR-003).
 */
@Injectable()
export class DraftScoring {
  private readonly logger = new Logger('advisor')

  constructor(
    @Inject(JudgeGate) private readonly gate: JudgeGate,
    @Inject(AdrViews) private readonly adrs: AdrViews,
    @Inject(SUBJECT_READER) private readonly subjects: SubjectReader,
    @Inject(Database) private readonly db: Database,
  ) {}

  /** 점검 요청의 대상이 ADR 초안이면 점수를 매겨 저장한다. 저장했으면 true */
  async score(requestId: string): Promise<boolean> {
    try {
      const request = await this.db.client.aiRequest.findUnique({
        where: { id: requestId },
        select: {
          requesterId: true,
          targetVersion: {
            select: {
              id: true,
              title: true,
              body: true,
              artifact: { select: { type: true, divisions: { select: { divisionId: true } } } },
            },
          },
        },
      })
      const version = request?.targetVersion
      if (!request || !version || version.artifact.type !== 'ADR') return false
      const actor = await this.subjects.load(request.requesterId)
      if (!actor?.active) return false
      const body = parseAdrBody(version.body)
      const grounds = await this.adrs.grounds(version.id)
      const result = await this.gate.run(actor, 'adrCheck', {
        state: draftState(version.title, body, grounds),
        questions: draftQuestions(grounds.some((g) => g.kind === 'baseline-item')),
        purpose: 'adr_check',
        divisionIds: version.artifact.divisions.map((d) => d.divisionId),
        target: { type: 'ai_request', id: requestId },
      })
      const board = result ? draftBoard(result.answers) : null
      if (!result || !board) return false
      await this.db.client.aiDraftScore.create({
        data: {
          requestId,
          model: result.model.slice(0, 80),
          overall: board.overall,
          dimensions: board.dimensions.map((d) => ({ ...d })),
          conflict: board.conflict,
          latencyMs: Math.round(result.latencyMs),
        },
      })
      return true
    } catch (error) {
      this.logger.warn(`초안 점수 건너뜀(${requestId}): ${String(error)}`)
      return false
    }
  }

  async board(requestId: string) {
    const row = await this.db.client.aiDraftScore.findUnique({ where: { requestId } })
    if (!row) return null
    return {
      model: row.model,
      overall: row.overall,
      conflict: row.conflict,
      latencyMs: row.latencyMs,
      createdAt: row.createdAt.toISOString(),
      dimensions: readList<DraftDimension>(row.dimensions, '점검 차원'),
    }
  }
}
