import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { ProjectService } from '../../taxonomy/index.js'
import { AdvisorStore } from '../infrastructure/advisor.store.js'
import { JudgeGate } from './judge-gate.js'
import { type JudgeAnswer, type JudgeQuestion, NOUL_YES } from './judge.js'
import { TransferPolicy } from './transfer-policy.js'

export type Area = 'AA' | 'TA' | 'DA'
const AREAS: readonly Area[] = ['AA', 'TA', 'DA']

/** 이 값 이상이고 AI 제안과 같으면 범위 확인을 건너뛴다(SC-003) */
export const AUTO_CONFIRM = 0.9
const NEW = 'new'
const NONE = 'none'
const REQUIREMENT_MAX = 8_000
const PROJECTS_MAX = 100

/** proposedScope.judgment 저장 모양 */
export interface ScopeJudgment {
  model: string
  division: { code: string; confidence: number }
  /** 프로젝트 코드 · new(새 프로젝트) · none(특정 프로젝트 없음) */
  project: { choice: string; confidence: number }
  areas: Record<Area, number>
  /** 부문·프로젝트 신뢰도 중 낮은 쪽 */
  confidence: number
  /** 판정과 AI 제안이 같은가 */
  agrees: boolean
  autoConfirmed: boolean
}

export interface ScopeProposal {
  divisionCode: string
  projectCode: string | null
  newProjectName: string | null
}

const AREA_QUESTION: Record<Area, string> = {
  AA: '이 요구사항을 검토하려면 응용 아키텍처(AA: 업무 기능 분해, 애플리케이션 구성, 서비스 간 연계·API) 관점이 필요한가?',
  TA: '이 요구사항을 검토하려면 기술 아키텍처(TA: 인프라·클라우드·미들웨어·보안·가용성·성능·기술 스택 선택) 관점이 필요한가?',
  DA: '이 요구사항을 검토하려면 데이터 아키텍처(DA: 데이터 모델, 데이터 저장·이관, 데이터 품질·거버넌스, 분석·데이터 흐름) 관점이 필요한가?',
}

const r3 = (p: number) => Math.round(p * 1000) / 1000

/** 판정 답 → 저장 모양. 답 꼴이 맞지 않으면 null */
export function decideScope(
  model: string,
  answers: Record<string, JudgeAnswer>,
  proposal: ScopeProposal,
): ScopeJudgment | null {
  const division = answers['division']
  const project = answers['project']
  if (division?.type !== 'choice' || project?.type !== 'choice') return null
  const areas = Object.fromEntries(
    AREAS.map((a) => {
      const answer = answers[`area_${a}`]
      return [a, answer?.type === 'noul' ? r3(answer.noul) : 0]
    }),
  ) as Record<Area, number>
  const expectedProject = proposal.projectCode ?? (proposal.newProjectName ? NEW : NONE)
  const agrees = division.choice === proposal.divisionCode && project.choice === expectedProject
  const confidence = Math.min(division.confidence, project.confidence)
  return {
    model,
    division: { code: division.choice, confidence: r3(division.confidence) },
    project: { choice: project.choice, confidence: r3(project.confidence) },
    areas,
    confidence: r3(confidence),
    agrees,
    // 새 프로젝트는 사람이 만들지 정해야 하므로 늘 묻는다
    autoConfirmed: agrees && confidence >= AUTO_CONFIRM && project.choice !== NEW,
  }
}

/** 판정한 관심 영역(예 경계 이상) */
export const judgedAreas = (j: ScopeJudgment): Area[] => AREAS.filter((a) => j.areas[a] >= NOUL_YES)

/**
 * 011 US2 범위 추정 신뢰도: 요구사항을 보고 부문·프로젝트를 보기 중에서 고르고 관심 영역을 따로 묻는다.
 * AI(Claude)가 낸 제안은 상태에 넣지 않는다(독립 판정이어야 합의가 의미 있다).
 */
@Injectable()
export class ScopeJudge {
  constructor(
    @Inject(JudgeGate) private readonly gate: JudgeGate,
    @Inject(AdvisorStore) private readonly store: AdvisorStore,
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(TransferPolicy) private readonly transfer: TransferPolicy,
  ) {}

  async judge(
    actor: Subject,
    request: { id: string; requirementText: string },
    proposal: ScopeProposal,
  ): Promise<ScopeJudgment | null> {
    const requirement = request.requirementText.trim()
    if (requirement.length < 10) return null
    const divisions = await this.store.divisions(this.projects.readableDivisions(actor))
    const proposed = divisions.find((d) => d.code === proposal.divisionCode)
    if (!proposed) return null
    const gate = await this.transfer.load()
    const page = await this.projects.list(actor, { status: 'active', page: 1, limit: PROJECTS_MAX })
    // 외부 전송을 끈 부문의 프로젝트 이름은 보내지 않는다(FR-002)
    const active = page.items.filter((p) => !gate.blocked([p.division]))
    const namesOf = (code: string) =>
      active
        .filter((p) => p.division === code)
        .map((p) => p.name)
        .join(', ')
        .slice(0, 200)
    const projectOptions: Record<string, string> = {}
    for (const p of active.filter((x) => x.division === proposal.divisionCode))
      projectOptions[p.code] = [
        p.name,
        p.description?.slice(0, 160),
        p.systems.length ? `시스템: ${p.systems.map((s) => s.name).join(', ')}` : null,
      ]
        .filter(Boolean)
        .join(' — ')
    projectOptions[NEW] = '목록에 맞는 진행 중 프로젝트가 없다(새 프로젝트로 봐야 함)'
    projectOptions[NONE] = '특정 프로젝트와 관계없는 일반 질문·전사 검토'
    const questions: Record<string, JudgeQuestion> = {
      division: {
        type: 'choice',
        instructions: '이 요구사항이 속한 사업부문은?',
        criteria: Object.fromEntries(
          divisions.map((d) => {
            if (d.code === 'COMMON') return [d.code, '전사 공통 — 특정 사업부문에 속하지 않음']
            const names = namesOf(d.code)
            return [d.code, names ? `${d.name} — 진행 중 프로젝트: ${names}` : d.name]
          }),
        ),
      },
      project: {
        type: 'choice',
        instructions: `사업부문이 ${proposed.name}(${proposed.code})라고 할 때, 이 요구사항이 해당하는 진행 중 프로젝트는?`,
        criteria: projectOptions,
      },
      ...Object.fromEntries(
        AREAS.map((a) => [
          `area_${a}`,
          { type: 'noul', instructions: AREA_QUESTION[a] } satisfies JudgeQuestion,
        ]),
      ),
    }
    const result = await this.gate.run(actor, 'scope', {
      purpose: 'scope',
      state: { requirement: requirement.slice(0, REQUIREMENT_MAX) },
      questions,
      divisionIds: [proposed.id],
      target: { type: 'ai_request', id: request.id },
    })
    return result ? decideScope(result.model, result.answers, proposal) : null
  }
}
