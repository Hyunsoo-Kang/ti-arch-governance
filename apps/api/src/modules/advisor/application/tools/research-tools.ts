import { z } from 'zod'
import { ARCHITECT_AREAS, type ArchitectArea, type DivisionCode } from '../../../../shared/authz/index.js'
import type { ListArtifactsQuery } from '../../../artifacts/index.js'
import type { BaselineConformance } from '../../../baselines/index.js'
import type { AssessmentDigests } from '../../../compliance/index.js'
import type { ReviewDigests } from '../../../gate-reviews/index.js'
import type { ProjectService, SystemService, TechnologyService } from '../../../taxonomy/index.js'
import { byScope, isOtherClient } from '../../domain/scope.js'
import type { ArtifactDigests } from '../artifact-digest.js'
import { judgeTechnologies } from '../tech-verdict.js'
import {
  citationBase,
  divisionCode,
  RESULT_MAX,
  type ToolContext,
  type ToolResult,
  type ToolSpec,
} from './tool-kit.js'

const TYPES = ['PRN', 'BSL', 'ADR', 'REV', 'CMP'] as const
type ArtifactType = (typeof TYPES)[number]

interface Hit {
  citation: string
  type: string
  title: string
  divisions: string[]
  project: string | null
  note?: string
  /** 고객사 범위 문서의 고객사 id(053) */
  clientIds?: string[]
  /** 맥락 밖 고객사 문서 — 판정 근거로 쓰지 말고 참고 사례로만(053) */
  reference?: true
}

const words = (query: string): string[] =>
  [
    ...new Set(
      query
        .trim()
        .split(/\s+/)
        .filter((w) => w.length >= 2),
    ),
  ].slice(0, 3)

interface SearchDeps {
  list: ListArtifactsQuery
  reviews: ReviewDigests
  assessments: AssessmentDigests
}

interface SearchInput {
  query: string
  types?: ArtifactType[] | undefined
  divisionCode?: string | undefined
  projectCode?: string | undefined
  area?: ArchitectArea | undefined
  limit?: number | undefined
}

interface SearchPlan {
  input: SearchInput
  types: readonly ArtifactType[]
  queries: (string | undefined)[]
  limit: number
}

type HitSink = Map<string, Hit>

const projectKey = (p: { division: string; code: string } | null): string | null =>
  p ? `${p.division}/${p.code}` : null

async function searchCatalog(deps: SearchDeps, ctx: ToolContext, plan: SearchPlan, hits: HitSink) {
  const { input, queries, limit } = plan
  for (const type of plan.types.filter((t) => t === 'PRN' || t === 'BSL' || t === 'ADR'))
    for (const q of queries) {
      const page = await deps.list.execute(ctx.actor, {
        type: type,
        q,
        ...(input.divisionCode ? { divisionAnyOf: [input.divisionCode as DivisionCode, 'COMMON'] } : {}),
        ...(input.projectCode ? { project: input.projectCode } : {}),
        ...(input.area ? { architectArea: input.area } : {}),
        includeDeprecated: false,
        limit: limit * 2,
      })
      for (const item of page.items)
        if (item.approvedVersionNo !== null)
          hits.set(item.code, {
            citation: `${item.code}@v${item.approvedVersionNo}`,
            type,
            title: item.title,
            divisions: item.divisions.map((d) => d.code),
            project: projectKey(item.project),
            ...(item.clients.length > 0
              ? {
                  clientIds: item.clients.map((c) => c.id),
                  note: `고객사: ${item.clients.map((c) => c.name).join(', ')}`,
                }
              : {}),
          })
    }
}

async function searchReviews(deps: SearchDeps, ctx: ToolContext, plan: SearchPlan, hits: HitSink) {
  if (!plan.types.includes('REV')) return
  for (const q of plan.queries)
    for (const r of await deps.reviews.search(ctx.actor, {
      ...(q ? { q } : {}),
      ...(plan.input.projectCode ? { project: plan.input.projectCode } : {}),
      limit: plan.limit,
    }))
      hits.set(r.citation, {
        citation: r.citation,
        type: 'REV',
        title: r.title,
        divisions: [r.division],
        project: projectKey(r.project),
        note: `${r.system.name} · ${r.gate}${r.result ? ` · ${r.result}` : ''}`,
      })
}

async function searchAssessments(deps: SearchDeps, ctx: ToolContext, plan: SearchPlan, hits: HitSink) {
  if (!plan.types.includes('CMP')) return
  for (const q of plan.queries)
    for (const a of await deps.assessments.search(ctx.actor, { ...(q ? { q } : {}), limit: plan.limit }))
      hits.set(a.citation, {
        citation: a.citation,
        type: 'CMP',
        title: a.title,
        divisions: [a.division],
        project: null,
        note: `${a.system}${a.grade ? ` · ${a.grade}` : ''}`,
      })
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
      '승인된 원칙(PRN)·기준선(BSL)·ADR·리뷰(REV)·컴플라이언스 평가(CMP) 검색. query는 짧은 낱말(빈 문자열이면 최근 것). ' +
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
      const terms = words(input.query)
      const plan: SearchPlan = {
        input,
        types: input.types?.length ? input.types : TYPES,
        queries: terms.length > 0 ? terms : [undefined],
        limit: input.limit ?? RESULT_MAX,
      }
      const hits: HitSink = new Map()
      await searchCatalog(deps, ctx, plan, hits)
      await searchReviews(deps, ctx, plan, hits)
      await searchAssessments(deps, ctx, plan, hits)
      return rankedResult([...hits.values()], ctx, plan.limit)
    },
  }
}

export function getArtifact(digests: ArtifactDigests): ToolSpec<{ citation: string }> {
  return {
    name: 'get_artifact',
    description:
      '산출물 승인 버전 하나의 요약(원칙 내용, 기준선 항목 #n, ADR 결정, 리뷰 체크리스트 C-n·지적 F-n, 평가 항목 K-n·B-n). citation은 `CODE@vN`',
    input: z.object({ citation: z.string().max(80) }),
    run: async (input, ctx) => {
      const digest = await digests.digest(ctx.actor, citationBase(input.citation.trim()))
      if (!digest) return { output: { found: false }, citations: [] }
      if (ctx.gate.blocked(digest.divisions))
        return { output: { found: false, reason: '전송 정책으로 제외' }, citations: [], excluded: 1 }
      const itemCitations =
        digest.type === 'BSL'
          ? ((digest.content as { items?: { citation: string }[] }).items ?? []).map((i) =>
              citationBase(i.citation),
            )
          : []
      return { output: digest, citations: [digest.citation, ...itemCitations] }
    },
  }
}

export function getProject(deps: {
  projects: ProjectService
  list: ListArtifactsQuery
  reviews: ReviewDigests
}): ToolSpec<{ divisionCode: string; projectCode: string }> {
  return {
    name: 'get_project',
    description: '프로젝트 상세: 기간·관련 시스템과 그 프로젝트의 승인 ADR·리뷰 인용',
    input: z.object({ divisionCode, projectCode: z.string().max(20) }),
    run: async (input, ctx) => {
      const project = await deps.projects.findByKey(ctx.actor, input.divisionCode, input.projectCode)
      if (!project || ctx.gate.blocked([project.division]))
        return { output: { found: false }, citations: [], excluded: project ? 1 : 0 }
      const key = `${project.division}/${project.code}`
      const adrs = await deps.list.execute(ctx.actor, { type: 'ADR', project: key, limit: RESULT_MAX })
      const reviews = await deps.reviews.search(ctx.actor, { project: key, limit: RESULT_MAX })
      const adrHits = adrs.items.flatMap((a) =>
        a.approvedVersionNo !== null
          ? [{ citation: `${a.code}@v${a.approvedVersionNo}`, title: a.title }]
          : [],
      )
      const reviewHits = reviews.map((r) => ({ citation: r.citation, title: r.title, result: r.result }))
      return {
        output: {
          project: {
            key,
            name: project.name,
            description: project.description,
            period: [project.startsOn, project.endsOn],
            status: project.status,
            systems: project.systems,
          },
          adrs: adrHits,
          reviews: reviewHits,
        },
        citations: [...adrHits, ...reviewHits].map((h) => h.citation),
      }
    },
  }
}

export function getSystem(deps: {
  systems: SystemService
  reviews: ReviewDigests
  assessments: AssessmentDigests
}): ToolSpec<{ name: string }> {
  return {
    name: 'get_system',
    description: '시스템(이름·별칭으로 찾기)과 그 시스템의 승인 리뷰·컴플라이언스 평가 인용',
    input: z.object({ name: z.string().min(1).max(80) }),
    run: async (input, ctx) => {
      const found = await deps.systems.search({ q: input.name, page: 1, limit: 1 })
      const system = found.items[0]
      if (!system) return { output: { found: false }, citations: [] }
      if (ctx.gate.blocked([system.division.code]))
        return { output: { found: false }, citations: [], excluded: 1 }
      const reviews = await deps.reviews.search(ctx.actor, { systemId: system.id, limit: RESULT_MAX })
      const assessments = (
        await deps.assessments.search(ctx.actor, { q: system.name, limit: RESULT_MAX })
      ).filter((a) => a.system === system.name)
      return {
        output: {
          system: {
            id: system.id,
            name: system.name,
            division: system.division.code,
            aliases: system.aliases,
          },
          reviews: reviews.map((r) => ({
            citation: r.citation,
            title: r.title,
            gate: r.gate,
            result: r.result,
          })),
          assessments: assessments.map((a) => ({
            citation: a.citation,
            title: a.title,
            grade: a.grade,
            rate: a.rate,
          })),
        },
        citations: [...reviews.map((r) => r.citation), ...assessments.map((a) => a.citation)],
      }
    },
  }
}

export function checkTechnologies(deps: {
  technologies: TechnologyService
  baselines: BaselineConformance
}): ToolSpec<{ names: string[]; divisionCode?: string | undefined }> {
  return {
    name: 'check_technologies',
    description:
      '기술 이름들을 부문 기준선과 대조(시스템 판정). 버전을 붙이면("Java 8", "Oracle 11g") 그 버전으로 판정. verdict: standard·allowed·assess·sunset·sunset_overdue·forbidden·unknown, item은 근거 기준선 항목, versions는 그 항목이 덮는 버전',
    input: z.object({
      names: z.array(z.string().min(1).max(80)).min(1).max(30),
      divisionCode: divisionCode.optional(),
    }),
    run: async (input, ctx) => {
      const division = (input.divisionCode ?? ctx.target.divisionCode ?? 'COMMON') as DivisionCode
      // 맥락 부문을 그대로 물을 때만 요청 고객사를 쓴다 — 다른 부문을 물으면 그 부문 규칙으로
      const sameDivision = !input.divisionCode || input.divisionCode === ctx.target.divisionCode
      const judged = await judgeTechnologies(
        deps,
        division,
        input.names.map((name) => ({ name })),
        sameDivision && ctx.target.clientId ? [ctx.target.clientId] : [],
      )
      const results = judged.map((j, i) => ({
        // 버전째 판정했으면 이름에도 버전을 남긴다 — 채팅 검증이 "Java 17" 문장을 "Java 8" 금지로 잡지 않게
        name: j.tech ? [j.tech.name, j.version].filter(Boolean).join(' ') : (input.names[i] ?? ''),
        verdict: j.verdict,
        item: j.entry?.citation ?? null,
        ...(j.entry ? { versions: j.entry.versionLabel } : {}),
        ...(j.versionUnclear
          ? { versionUnclear: true, note: '버전마다 판정이 다르다 — 버전을 붙여 다시 물어라' }
          : {}),
        ...(j.entry?.sunsetOn ? { sunsetOn: j.entry.sunsetOn } : {}),
      }))
      return {
        output: { division, results },
        citations: results.flatMap((r) => (r.item ? [citationBase(r.item)] : [])),
      }
    },
  }
}
