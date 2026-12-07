import { z } from 'zod'
import { CURRENT_SYSTEM_CONCERN, type Section, SECTIONS } from '../../domain/advice.js'
import type { RequestQueries } from '../request.queries.js'
import type { ClaimView } from '../request.views.js'
import { citationBase, type ToolSpec } from './tool-kit.js'

export const GET_ADVICE = 'get_advice'

/** 근거 설명은 앞부분만 — 한 권고가 도구 출력 한도를 넘지 않게 */
const RATIONALE_MAX = 280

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
      'AI 권고 결과 하나(요청 id)를 읽는다: 단계(presales 사전영업 브리프 / rfp 권고서)·요약·해 본 유형인지·구역별 주장과 확인된 인용',
    input: z.object({ requestId: z.uuid() }),
    run: async ({ requestId }, ctx) => {
      const found = await queries.forChat(ctx.actor, requestId)
      if (!found) return { output: { error: '아직 결과가 없는 요청입니다' }, citations: [] }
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
