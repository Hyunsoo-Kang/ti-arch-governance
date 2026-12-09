import { z } from 'zod'
import { CURRENT_SYSTEM_CONCERN, type Section, SECTIONS } from '../../domain/advice.js'
import { matrixCounts, readableTokens } from '../../domain/proposal.js'
import { orNullIfMissing } from '../../../../shared/errors/missing.js'
import type { RequestQueries } from '../request.queries.js'
import type { ClaimView } from '../request.views.js'
import { citationBase, type ToolSpec } from './tool-kit.js'

export const GET_ADVICE = 'get_advice'

/** 근거 설명은 앞부분만 — 한 권고가 도구 출력 한도를 넘지 않게 */
const RATIONALE_MAX = 280
/** 제안 초안 장 본문은 앞부분만(장 10개 안팎). 도식 코드는 빼고 자리만 남긴다 */
const SECTION_BODY_MAX = 2500
const MERMAID = /```mermaid[\s\S]*?```/g

type ProposalForChat = NonNullable<Awaited<ReturnType<RequestQueries['proposalForChat']>>>

/** 제안 초안(054)을 채팅이 읽는 꼴로: 골격·장 본문(인용 토큰은 읽는 꼴)·추적표 집계·미대응·점검 */
function proposalDigest(found: ProposalForChat) {
  const { request, outline } = found
  return {
    id: request.displayId,
    stage: 'proposal',
    division: request.division,
    project: request.project?.name ?? null,
    ...(found.strategyNote ? { strategyNote: found.strategyNote } : {}),
    summary: outline.summary,
    concerns: outline.concerns,
    decisions: outline.decisions.map((d) => ({ ...d, citations: d.citations.map((c) => c.ref) })),
    // 056 팔로업 상태: 확인·바뀜·틀림 가정과 고객 답을 함께 준다
    assumptions: outline.assumptions.map((a) =>
      withState(found, a.key, { key: a.key, statement: a.statement }),
    ),
    questions: outline.questions.map((q) => withState(found, q.key, { key: q.key, question: q.question })),
    ...(found.latestRelease
      ? { latestRelease: `v${found.latestRelease.number} (${found.latestRelease.createdAt.slice(0, 10)})` }
      : {}),
    sections: found.sections.map((s) => {
      const body = readableTokens(s.body).replace(MERMAID, '[도식]')
      return {
        key: s.key,
        title: s.title,
        body: body.length > SECTION_BODY_MAX ? `${body.slice(0, SECTION_BODY_MAX)}…(생략)` : body,
        citations: s.citations.map((c) => (c.reference ? `${c.ref} (참고 사례)` : c.ref)),
      }
    }),
    matrix: {
      counts: matrixCounts(found.matrix),
      notMet: found.matrix
        .filter((r) => r.status === 'unmet' || r.status === 'partial')
        .map((r) => `${r.requirementId} ${r.title} [${r.status}]`),
    },
    findings: found.findings.map((f) => ({
      key: f.key,
      kind: f.kind,
      section: f.sectionKey,
      message: f.message,
    })),
  }
}

function withState<T extends object>(found: ProposalForChat, key: string, base: T) {
  const state = found.items.find((i) => i.key === key)
  return state && state.status !== 'open'
    ? { ...base, status: state.status, ...(state.content ? { content: state.content } : {}) }
    : base
}

/** 제안 초안의 확인된 인용(장·결정) */
const proposalRefs = (found: ProposalForChat): string[] => [
  ...found.sections.flatMap((s) => s.citations.map((c) => c.ref)),
  ...found.outline.decisions.flatMap((d) =>
    d.citations.filter((c) => c.verdict !== 'removed').map((c) => c.ref),
  ),
]

function claimDigest(c: ClaimView) {
  return {
    key: c.key,
    statement: c.statement,
    ...(c.rationale ? { rationale: c.rationale.slice(0, RATIONALE_MAX) } : {}),
    ...(c.stance ? { stance: c.stance } : {}),
    ...(c.technology
      ? { technology: [c.technology.name, c.technology.version].filter(Boolean).join(' ') }
      : {}),
    ...(c.baselineVerdict
      ? {
          baseline: [c.baselineVerdict.status, c.baselineVerdict.versions].filter(Boolean).join(' · '),
          ...(c.baselineVerdict.versionUnclear ? { versionUnclear: true } : {}),
        }
      : {}),
    ...(c.pros?.length ? { pros: c.pros } : {}),
    ...(c.cons?.length ? { cons: c.cons } : {}),
    ...(c.concern && c.concern !== CURRENT_SYSTEM_CONCERN ? { concern: c.concern } : {}),
    ground: c.tier ?? (c.grounded ? 'standard' : 'general'),
    ...(c.facts?.length ? { facts: c.facts } : {}),
    citations: c.citations.map((x) => x.ref),
  }
}

/**
 * 채팅이 보고 있는 AI 권고를 읽는다(047). 권고의 확인된 인용은 이 호출이 돌려준 것으로 쳐서 채팅이 인용할 수 있다.
 * 볼 수 없는 권고는 없는 것과 같다.
 */
export function getAdvice(queries: RequestQueries): ToolSpec<{ requestId: string }> {
  return {
    name: GET_ADVICE,
    description:
      'AI 권고 결과 하나(요청 id)를 읽는다: 단계(presales 사전영업 브리프 / rfp 권고서)·요약·해 본 유형인지·구역별 주장과 확인된 인용. ' +
      '제안 초안(stage proposal)이면 골격(관심사·결정·가정·질문)·장별 본문·요구사항 추적 집계·점검 지적',
    input: z.object({ requestId: z.uuid() }),
    run: async ({ requestId }, ctx) => {
      const found = await queries.forChat(ctx.actor, requestId)
      if (!found) {
        const proposal = await orNullIfMissing(queries.proposalForChat(ctx.actor, requestId))
        if (proposal)
          return { output: proposalDigest(proposal), citations: proposalRefs(proposal).map(citationBase) }
        return { output: { error: '아직 결과가 없는 요청입니다' }, citations: [] }
      }
      const { request, advice } = found
      const sections = Object.fromEntries(
        SECTIONS.flatMap((s: Section) =>
          advice.sections[s].length > 0 ? [[s, advice.sections[s].map(claimDigest)]] : [],
        ),
      )
      const refs = SECTIONS.flatMap((s) => advice.sections[s].flatMap((c) => c.citations.map((x) => x.ref)))
      return {
        output: {
          id: request.displayId,
          stage: request.stage,
          division: request.division,
          project: request.project?.name ?? null,
          summary: advice.summary,
          ...(advice.scopeNote ? { scopeNote: advice.scopeNote } : {}),
          experience: {
            level: advice.experience.level,
            unknownConcerns: advice.experience.unknown,
            similarCases: advice.experience.similar,
          },
          coverage: advice.coverage.level,
          sections,
          ...(advice.assumptionChecks.length > 0 ? { assumptionChecks: advice.assumptionChecks } : {}),
        },
        citations: refs.map(citationBase),
      }
    },
  }
}
