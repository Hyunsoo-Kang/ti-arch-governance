import { randomUUID } from 'node:crypto'
import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { ArtifactReader } from '../../artifacts/index.js'
import { AssessmentViews, JUDGMENTS, type Judgment } from '../../compliance/index.js'
import { DivisionDirectory } from '../../users/index.js'
import { JudgeGate } from './judge-gate.js'
import type { JudgeAnswer, JudgeQuestion } from './judge.js'

type VersionView = Awaited<ReturnType<AssessmentViews['versionView']>>
type ItemView = VersionView['items'][number]

/** 판정 보기. 평가 도메인이 쓰는 판정 네 가지(006 cmp@1 judgment.value) 그대로, 한 줄 설명을 붙인다 */
export const VERDICT_CRITERIA: Record<Judgment, string> = {
  compliant:
    '준수: 답변과 설명이 기준을 충족함을 보여 주고, 증빙이 필요한 항목(evidenceRequired)이면 증빙도 이를 뒷받침한다',
  noncompliant:
    '미준수: 답변이나 설명이 기준을 충족하지 못함을 보여 주거나, 증빙이 필요한 항목인데 증빙이 없거나 답변과 어긋난다',
  exception:
    '예외 승인 필요: 기준을 충족하지 못하지만 승인된 ADR이나 정당한 사유로 기한을 두고 예외를 둘 만하다',
  na: '해당 없음: 이 시스템에는 이 기준이 적용되지 않는다',
}

const LEVEL_KO: Record<string, string> = { prohibited: '금지', sunset: '퇴출 예정' }
const SELF_KO: Record<string, string> = { met: '충족', unmet: '미충족', na: '해당 없음' }
const NOTE_MAX = 1_500
/** 한 요청에 담는 항목 수(요청당 64k 토큰 한도를 넉넉히 피한다) */
export const ITEMS_PER_REQUEST = 25

export interface Suggestion {
  itemKey: string
  choice: Judgment
  confidence: number
  probabilities: Record<string, number>
  /** 증빙이 답변을 뒷받침할 확률. 증빙이 없으면 null */
  evidenceSupport: number | null
}

export interface PrejudgmentView {
  runId: string | null
  model: string | null
  createdAt: string | null
  suggestions: Suggestion[]
}

const isJudgment = (v: string): v is Judgment => (JUDGMENTS as readonly string[]).includes(v)
const verdictName = (key: string) => `verdict_${key.replace('-', '_')}`
const evidenceName = (key: string) => `evidence_${key.replace('-', '_')}`
const clip = (text: string) => (text.length > NOTE_MAX ? `${text.slice(0, NOTE_MAX)}…` : text)

function hasEvidence(item: ItemView): boolean {
  return item.self.note.trim().length > 0 || item.self.links.length > 0 || item.self.citations.length > 0
}

/** 판정 상태의 항목 하나: 기준(평가표 질문 또는 기준선 항목)과 팀의 자가 점검 답변·증빙 */
export function itemState(item: ItemView): Record<string, unknown> {
  const criterion =
    item.kind === 'baseline'
      ? {
          kind: '기준선 대조',
          technology: item.technology?.name ?? null,
          versionRange: item.versionLabel,
          adoptionLevel: item.level ? (LEVEL_KO[item.level] ?? item.level) : null,
          baseline: item.grounds.map((g) => g.label),
          approvedExceptionAdr: item.adrCandidate,
        }
      : {
          kind: '평가표 항목',
          question: item.question,
          guide: item.guide,
          evidenceRequired: item.evidenceRequired,
          grounds: item.grounds.map((g) => (g.title ? `${g.label} ${g.title}` : g.label)),
        }
  return {
    criterion,
    selfCheck: {
      answer: item.self.answer ? SELF_KO[item.self.answer] : null,
      explanation: clip(item.self.note),
      links: item.self.links.map((l) => l.name),
      citedEvidence: item.self.citations.map((c) => (c.title ? `${c.label} ${c.title}` : c.label)),
    },
  }
}

export function itemQuestions(item: ItemView): Record<string, JudgeQuestion> {
  const questions: Record<string, JudgeQuestion> = {
    [verdictName(item.key)]: {
      type: 'choice',
      instructions: `평가 항목 ${item.key}의 기준과 자가 점검 답변·증빙을 볼 때 심사자가 내릴 판정은?`,
      criteria: { ...VERDICT_CRITERIA },
    },
  }
  if (hasEvidence(item))
    questions[evidenceName(item.key)] = {
      type: 'noul',
      instructions: `평가 항목 ${item.key}의 설명·링크·인용 증빙이 자가 점검 답변을 뒷받침하는가?`,
    }
  return questions
}

/** 판정 답을 항목별 제안으로. 보기에 없는 답은 버린다 */
export function suggestionsOf(
  items: readonly ItemView[],
  answers: Record<string, JudgeAnswer>,
): Suggestion[] {
  return items.flatMap((item) => {
    const verdict = answers[verdictName(item.key)]
    if (verdict?.type !== 'choice' || !isJudgment(verdict.choice)) return []
    const evidence = answers[evidenceName(item.key)]
    return [
      {
        itemKey: item.key,
        choice: verdict.choice,
        confidence: verdict.confidence,
        probabilities: verdict.probabilities,
        evidenceSupport: evidence?.type === 'noul' ? evidence.noul : null,
      },
    ]
  })
}

function chunks<T>(list: readonly T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size))
  return out
}

/**
 * 컴플라이언스 사전 판정(011 US4). 자가 점검 답변마다 판정 보기 중 하나를 고르고 신뢰도를 붙여 저장한다.
 * 판정을 바꾸지 않는다(심사자가 제안을 눌러 기존 판정 흐름으로 저장, FR-005). 판정할 수 있는 사람만 부른다.
 */
@Injectable()
export class CompliancePrejudgment {
  constructor(
    @Inject(AssessmentViews) private readonly views: AssessmentViews,
    @Inject(JudgeGate) private readonly gate: JudgeGate,
    @Inject(Database) private readonly db: Database,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(DivisionDirectory) private readonly divisions: DivisionDirectory,
  ) {}

  /** 판정 화면을 여는 사람: 결과만 보는 사람(영업)·못 보는 사람은 404 */
  private async fullVersion(actor: Subject, code: string, versionNo: number) {
    const detail = await this.views.detail(actor, code)
    if (detail.kind !== 'detail') throw new DomainError('not-found', '평가 없음')
    const version = await this.views.versionView(actor, code, versionNo)
    return { detail, version }
  }

  private async versionId(code: string, versionNo: number): Promise<string> {
    const id = await this.reader.versionId(code, versionNo)
    if (!id) throw new DomainError('not-found', '버전 없음')
    return id
  }

  async run(actor: Subject, code: string, versionNo: number): Promise<PrejudgmentView> {
    const { detail, version } = await this.fullVersion(actor, code, versionNo)
    if (!version.editable.judgment) throw new DomainError('forbidden', '이 평가를 판정할 수 없음')
    const answered = version.items.filter((i) => i.self.answer !== null)
    if (answered.length === 0)
      throw new DomainError('validation', '자가 점검 답변이 없습니다', {
        errors: [{ field: 'items', message: '판정할 자가 점검 답변이 없습니다' }],
      })
    const divisionId = await this.divisions.idOf(detail.system.division)
    const versionId = await this.versionId(code, versionNo)
    const results = await Promise.all(
      chunks(answered, ITEMS_PER_REQUEST).map(async (group) => {
        const result = await this.gate.run(actor, 'compliance', {
          state: {
            assessment: { system: detail.system.name, title: version.title },
            items: Object.fromEntries(group.map((i) => [i.key, itemState(i)])),
          },
          questions: Object.assign({}, ...group.map(itemQuestions)) as Record<string, JudgeQuestion>,
          purpose: 'compliance',
          divisionIds: divisionId ? [divisionId] : [],
          target: { type: 'cmp_version', id: versionId },
        })
        return result ? { model: result.model, suggestions: suggestionsOf(group, result.answers) } : null
      }),
    )
    const done = results.filter((r) => r !== null)
    const suggestions = done.flatMap((r) => r.suggestions)
    if (suggestions.length === 0) throw new DomainError('ai-unavailable', '지금은 AI 사전 판정을 할 수 없음')
    const runId = randomUUID()
    const model = done[0]?.model.slice(0, 80) ?? ''
    const createdAt = new Date()
    await this.db.client.aiComplianceSuggestion.createMany({
      data: suggestions.map((s) => ({
        runId,
        versionId,
        itemKey: s.itemKey,
        choice: s.choice,
        confidence: s.confidence,
        probabilities: s.probabilities,
        evidenceSupport: s.evidenceSupport,
        model,
        requestedBy: actor.userId,
        createdAt,
      })),
    })
    return { runId, model, createdAt: createdAt.toISOString(), suggestions }
  }

  /** 이 버전의 마지막 사전 판정 */
  async latest(actor: Subject, code: string, versionNo: number): Promise<PrejudgmentView> {
    await this.fullVersion(actor, code, versionNo)
    const versionId = await this.versionId(code, versionNo)
    const last = await this.db.client.aiComplianceSuggestion.findFirst({
      where: { versionId },
      orderBy: { createdAt: 'desc' },
      select: { runId: true },
    })
    if (!last) return { runId: null, model: null, createdAt: null, suggestions: [] }
    const rows = await this.db.client.aiComplianceSuggestion.findMany({
      where: { runId: last.runId },
      orderBy: { itemKey: 'asc' },
    })
    return {
      runId: last.runId,
      model: rows[0]?.model ?? null,
      createdAt: rows[0]?.createdAt.toISOString() ?? null,
      suggestions: rows.flatMap((r) =>
        isJudgment(r.choice)
          ? [
              {
                itemKey: r.itemKey,
                choice: r.choice,
                confidence: r.confidence,
                probabilities: r.probabilities as Record<string, number>,
                evidenceSupport: r.evidenceSupport,
              },
            ]
          : [],
      ),
    }
  }
}
