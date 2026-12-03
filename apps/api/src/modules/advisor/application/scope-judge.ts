import { Inject, Injectable } from '@nestjs/common'
import { ARCHITECT_AREAS, type ArchitectArea, type Subject } from '../../../shared/authz/index.js'
import { ProjectService } from '../../taxonomy/index.js'
import { DivisionDirectory, type DivisionRow } from '../infrastructure/division-directory.js'
import { JudgeGate } from './judge-gate.js'
import { type JudgeAnswer, type JudgeQuestion, round3 } from './judge.js'
import { NOUL_YES, SCOPE_AUTO_CONFIRM } from './judge-thresholds.js'
import { TransferPolicy } from './transfer-policy.js'

const NEW = 'new'
const NONE = 'none'
const MIN_REQUIREMENT_CHARS = 10
const REQUIREMENT_MAX = 8_000
const PROJECTS_MAX = 100

/** proposedScope.judgment 저장 모양 */
export interface ScopeJudgment {
  model: string
  division: { code: string; confidence: number }
  /** 프로젝트 코드 · new(새 프로젝트) · none(특정 프로젝트 없음) */
  project: { choice: string; confidence: number }
  areas: Record<ArchitectArea, number>
  /** 부문·프로젝트 신뢰도 중 낮은 쪽 */
  confidence: number
  agrees: boolean
  autoConfirmed: boolean
}

export interface ScopeProposal {
  divisionCode: string
  projectCode: string | null
  newProjectName: string | null
}

const AREA_QUESTION: Record<ArchitectArea, string> = {
  AA: '이 요구사항을 검토하려면 응용 아키텍처(AA: 업무 기능 분해, 애플리케이션 구성, 서비스 간 연계·API) 관점이 필요한가?',
  TA: '이 요구사항을 검토하려면 기술 아키텍처(TA: 인프라·클라우드·미들웨어·보안·가용성·성능·기술 스택 선택) 관점이 필요한가?',
  DA: '이 요구사항을 검토하려면 데이터 아키텍처(DA: 데이터 모델, 데이터 저장·이관, 데이터 품질·거버넌스, 분석·데이터 흐름) 관점이 필요한가?',
}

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
    ARCHITECT_AREAS.map((a) => {
      const answer = answers[`area_${a}`]
      return [a, answer?.type === 'noul' ? round3(answer.noul) : 0]
    }),
  ) as Record<ArchitectArea, number>
  const expectedProject = proposal.projectCode ?? (proposal.newProjectName ? NEW : NONE)
  const agrees = division.choice === proposal.divisionCode && project.choice === expectedProject
  const confidence = Math.min(division.confidence, project.confidence)
  return {
    model,
    division: { code: division.choice, confidence: round3(division.confidence) },
    project: { choice: project.choice, confidence: round3(project.confidence) },
    areas,
    confidence: round3(confidence),
    agrees,
    // 새 프로젝트는 사람이 만들지 정해야 하므로 늘 묻는다
    autoConfirmed: agrees && confidence >= SCOPE_AUTO_CONFIRM && project.choice !== NEW,
  }
}

/** 판정한 관심 영역(예 경계 이상) */
export const judgedAreas = (j: ScopeJudgment): ArchitectArea[] =>
  ARCHITECT_AREAS.filter((a) => j.areas[a] >= NOUL_YES)

/**
 * 011 US2 범위 추정 신뢰도: 요구사항을 보고 부문·프로젝트를 보기 중에서 고르고 관심 영역을 따로 묻는다.
 * AI(Claude)가 낸 제안은 상태에 넣지 않는다(독립 판정이어야 합의가 의미 있다).
 */
@Injectable()
export class ScopeJudge {
  constructor(
    @Inject(JudgeGate) private readonly gate: JudgeGate,
    @Inject(DivisionDirectory) private readonly divisionDirectory: DivisionDirectory,
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(TransferPolicy) private readonly transfer: TransferPolicy,
  ) {}

  async judge(
    actor: Subject,
    request: { id: string; requirementText: string },
    proposal: ScopeProposal,
  ): Promise<ScopeJudgment | null> {
    const requirement = request.requirementText.trim()
    if (requirement.length < MIN_REQUIREMENT_CHARS) return null
    const divisions = await this.divisionDirectory.list(this.projects.readableDivisions(actor))
    const proposed = divisions.find((d) => d.code === proposal.divisionCode)
    if (!proposed) return null
    const result = await this.gate.run(actor, 'scope', {
      purpose: 'scope',
      state: { requirement: requirement.slice(0, REQUIREMENT_MAX) },
      questions: scopeQuestions(divisions, proposed, await this.transferableProjects(actor)),
      divisionIds: [proposed.id],
      target: { type: 'ai_request', id: request.id },
    })
    return result ? decideScope(result.model, result.answers, proposal) : null
  }

  /** 외부 전송을 끈 부문의 프로젝트 이름은 보내지 않는다(FR-002) */
  private async transferableProjects(actor: Subject): Promise<ProjectItem[]> {
    const gate = await this.transfer.load()
    const page = await this.projects.list(actor, { status: 'active', page: 1, limit: PROJECTS_MAX })
    return page.items.filter((p) => !gate.blocked([p.division]))
  }
}

type ProjectItem = Awaited<ReturnType<ProjectService['list']>>['items'][number]

function projectOption(p: ProjectItem): string {
  return [
    p.name,
    p.description?.slice(0, 160),
    p.systems.length ? `시스템: ${p.systems.map((s) => s.name).join(', ')}` : null,
  ]
    .filter(Boolean)
    .join(' — ')
}

function scopeQuestions(
  divisions: readonly DivisionRow[],
  proposed: DivisionRow,
  active: readonly ProjectItem[],
): Record<string, JudgeQuestion> {
  const namesOf = (code: string) =>
    active
      .filter((p) => p.division === code)
      .map((p) => p.name)
      .join(', ')
      .slice(0, 200)
  const projectOptions: Record<string, string> = {}
  for (const p of active.filter((x) => x.division === proposed.code))
    projectOptions[p.code] = projectOption(p)
  projectOptions[NEW] = '목록에 맞는 진행 중 프로젝트가 없다(새 프로젝트로 봐야 함)'
  projectOptions[NONE] = '특정 프로젝트와 관계없는 일반 질문·전사 검토'
  return {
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
      ARCHITECT_AREAS.map((a) => [
        `area_${a}`,
        { type: 'noul', instructions: AREA_QUESTION[a] } satisfies JudgeQuestion,
      ]),
    ),
  }
}
