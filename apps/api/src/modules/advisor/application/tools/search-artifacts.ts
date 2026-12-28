import { z } from 'zod'
import { ARCHITECT_AREAS, type ArchitectArea, type DivisionCode } from '../../../../shared/authz/index.js'
import type { TermHit, TermNames } from '../../../../shared/text/term-match.js'
import type { ListArtifactsQuery, SearchApprovedQuery } from '../../../artifacts/index.js'
import type { AssessmentDigests, AssessmentHit } from '../../../compliance/index.js'
import type { ReviewDigests, ReviewHit } from '../../../gate-reviews/index.js'
import type { SystemService, TechnologyService } from '../../../taxonomy/index.js'
import { byScope, isOtherClient } from '../../domain/scope.js'
import { expandWords, relevance, splitWords } from '../../domain/search-terms.js'
import { divisionCode, RESULT_MAX, type ToolContext, type ToolResult, type ToolSpec } from './tool-kit.js'

const CATALOG_TYPES = ['PRN', 'BSL', 'ADR'] as const
const TYPES = [...CATALOG_TYPES, 'REV', 'CMP'] as const
type SearchType = (typeof TYPES)[number]

/** 흔한 낱말이 항목 수십 개에 맞아도 도구 출력 크기를 넘기지 않게 */
const MATCHED_MAX = 8

interface Hit {
  citation: string
  type: SearchType
  title: string
  divisions: string[]
  project: string | null
  note?: string
  /** 내용에서 맞은 항목 번호(C-n·F-n·K-n·B-n·summary). 글은 싣지 않는다 */
  matchedIn?: string[]
  /** 고객사 범위 문서의 고객사 id(053) */
  clientIds?: string[]
}

interface ScoredHit extends Hit {
  score: number
}

interface SearchDeps {
  list: ListArtifactsQuery
  approved: SearchApprovedQuery
  reviews: ReviewDigests
  assessments: AssessmentDigests
  technologies: TechnologyService
  systems: SystemService
}

interface SearchInput {
  query: string
  types?: SearchType[] | undefined
  divisionCode?: string | undefined
  projectCode?: string | undefined
  area?: ArchitectArea | undefined
  limit?: number | undefined
}

const projectKey = (p: { division: string; code: string } | null): string | null =>
  p ? `${p.division}/${p.code}` : null

const scored = (hit: Hit, hits: readonly TermHit[]): ScoredHit => ({ ...hit, score: relevance(hits) })

const matched = (keys: readonly string[]) =>
  keys.length > 0 ? { matchedIn: keys.slice(0, MATCHED_MAX) } : {}

function catalogHit(item: {
  code: string
  type: string
  versionNo: number
  title: string
  divisions: string[]
  clients: { id: string; name: string }[]
  project: { division: string; code: string } | null
}): Hit {
  return {
    citation: `${item.code}@v${item.versionNo}`,
    type: item.type as SearchType,
    title: item.title,
    divisions: item.divisions,
    project: projectKey(item.project),
    ...(item.clients.length > 0
      ? {
          clientIds: item.clients.map((c) => c.id),
          note: `고객사: ${item.clients.map((c) => c.name).join(', ')}`,
        }
      : {}),
  }
}

const reviewHit = (r: ReviewHit): Hit => ({
  citation: r.citation,
  type: 'REV',
  title: r.title,
  divisions: [r.division],
  project: projectKey(r.project),
  note: `${r.system.name} · ${r.gate}${r.result ? ` · ${r.result}` : ''}`,
})

const assessmentHit = (a: AssessmentHit): Hit => ({
  citation: a.citation,
  type: 'CMP',
  title: a.title,
  divisions: [a.division],
  project: null,
  note: `${a.system}${a.grade ? ` · ${a.grade}` : ''}`,
})

const catalogFilter = (input: SearchInput) => ({
  ...(input.divisionCode ? { divisionAnyOf: [input.divisionCode as DivisionCode, 'COMMON' as const] } : {}),
  ...(input.projectCode ? { project: input.projectCode } : {}),
  ...(input.area ? { architectArea: input.area } : {}),
})

const catalogTypes = (types: readonly SearchType[]) => CATALOG_TYPES.filter((t) => types.includes(t))

/** 찾을 낱말이 없으면 최근 문서 */
async function recent(
  deps: SearchDeps,
  ctx: ToolContext,
  input: SearchInput,
  types: readonly SearchType[],
  limit: number,
): Promise<Hit[]> {
  const hits: Hit[] = []
  for (const type of catalogTypes(types)) {
    const page = await deps.list.execute(ctx.actor, {
      type,
      ...catalogFilter(input),
      includeDeprecated: false,
      limit: limit * 2,
    })
    for (const item of page.items)
      if (item.approvedVersionNo !== null)
        hits.push(
          catalogHit({
            ...item,
            versionNo: item.approvedVersionNo,
            divisions: item.divisions.map((d) => d.code),
          }),
        )
  }
  if (types.includes('REV')) {
    const project = input.projectCode ? { project: input.projectCode } : {}
    hits.push(...(await deps.reviews.search(ctx.actor, { ...project, limit })).map(reviewHit))
  }
  if (types.includes('CMP'))
    hits.push(...(await deps.assessments.search(ctx.actor, { limit })).map(assessmentHit))
  return hits
}

/** 낱말에 맞은 문서 전부, 관련도 순. 점수가 같으면 종류 순서와 최근 순서를 지킨다 */
async function matching(
  deps: SearchDeps,
  ctx: ToolContext,
  input: SearchInput,
  types: readonly SearchType[],
  terms: readonly TermNames[],
): Promise<Hit[]> {
  const wanted = catalogTypes(types)
  const [catalog, reviews, assessments] = await Promise.all([
    deps.approved.execute(ctx.actor, { terms, types: wanted, ...catalogFilter(input) }),
    types.includes('REV') ? deps.reviews.searchTerms(ctx.actor, { terms, project: input.projectCode }) : [],
    types.includes('CMP') ? deps.assessments.searchTerms(ctx.actor, terms) : [],
  ])
  const all = [
    ...wanted.flatMap((type) =>
      catalog.filter((m) => m.type === type).map((m) => scored(catalogHit(m), m.hits)),
    ),
    ...reviews.map((r) => scored({ ...reviewHit(r), ...matched(r.matchedIn) }, r.hits)),
    ...assessments.map((a) => scored({ ...assessmentHit(a), ...matched(a.matchedIn) }, a.hits)),
  ]
  return all.sort((a, b) => b.score - a.score).map(({ score: _score, ...hit }) => hit)
}

/** 전송이 막힌 부문은 빼고 범위 우선순위로 자른다 */
function rankedResult(all: readonly Hit[], ctx: ToolContext, limit: number): ToolResult {
  const allowed = all.filter((h) => !ctx.gate.blocked(h.divisions))
  const ranked = byScope(
    allowed.map((h) => ({
      ...h,
      projectId: h.project,
      systemIds: [] as string[],
      divisionCodes: h.divisions,
    })),
    { ...ctx.target, projectId: ctx.target.projectKey },
  )
  const shown = ranked
    .slice(0, limit)
    .map(({ projectId: _p, systemIds: _s, divisionCodes: _d, clientIds: _c, ...h }) =>
      // 맥락 밖 고객사 문서는 판정 근거로 쓰지 말고 참고 사례로만(053)
      isOtherClient({ clientIds: _c ?? [] }, ctx.target)
        ? { ...h, reference: true as const, note: `참고 사례(다른 고객사, 판정 근거 아님) · ${h.note ?? ''}` }
        : h,
    )
  return {
    output: { items: shown },
    citations: shown.map((h) => h.citation),
    excluded: all.length - allowed.length,
    truncated: ranked.length > shown.length,
  }
}

export function searchArtifacts(deps: SearchDeps): ToolSpec<SearchInput> {
  return {
    name: 'search_artifacts',
    description:
      '승인된 원칙(PRN)·기준선(BSL)·ADR·리뷰(REV)·컴플라이언스 평가(CMP) 검색. query는 띄어 쓴 짧은 낱말(앞 6개까지, 빈 문자열이면 최근 것). ' +
      '많은 낱말이 맞고 제목에 맞은 것이 앞에 온다. 기술·시스템은 별칭도 함께 찾는다. ' +
      'matchedIn은 리뷰·평가에서 낱말이 맞은 항목(C-n·F-n·K-n·B-n·summary)이고 내용은 get_artifact로 읽는다. ' +
      'projectCode는 `{부문}/{코드}`. 결과 인용(citation)은 get_artifact로 자세히 본다',
    input: z.object({
      query: z.string().max(200),
      types: z.array(z.enum(TYPES)).max(TYPES.length).optional(),
      divisionCode: divisionCode.optional(),
      projectCode: z.string().max(40).optional(),
      area: z.enum(ARCHITECT_AREAS).optional(),
      limit: z.number().int().min(1).max(RESULT_MAX).optional(),
    }),
    run: async (input, ctx) => {
      const types = input.types?.length ? input.types : TYPES
      const limit = input.limit ?? RESULT_MAX
      const words = splitWords(input.query)
      if (words.length === 0) return rankedResult(await recent(deps, ctx, input, types, limit), ctx, limit)
      const aliases = await Promise.all([deps.technologies.namesOf(words), deps.systems.namesOf(words)])
      return rankedResult(await matching(deps, ctx, input, types, expandWords(words, aliases)), ctx, limit)
    },
  }
}
