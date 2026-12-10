import { Inject, Injectable } from '@nestjs/common'
import { REQUIREMENT_ID_PATTERN } from '@tig/rules'
import type { DivisionCode, Subject } from '../../../shared/authz/index.js'
import { ListArtifactsQuery } from '../../artifacts/index.js'
import { DivisionDirectory } from '../infrastructure/division-directory.js'
import { type ArtifactDigest, ArtifactDigests } from './artifact-digest.js'
import { citationBase } from './tools/tool-kit.js'

/**
 * 054 제안 초안의 제약 목록. 모델이 찾게 두지 않고 서버가 모아 프롬프트에 넣는다(빠지면 안 되므로).
 * 승인본만, 요청자 권한으로. 순서는 고객사 → 부문 → 전사 공통, 넘치면 공통부터 줄인다.
 * 다른 고객사 범위 산출물과 다른 프로젝트의 ADR·원칙(067)은 제약이 아니다(참고 사례는 도구로 찾는다).
 */

export type ConstraintTier = 'client' | 'division' | 'common'

export interface Constraint {
  citation: string
  type: 'PRN' | 'BSL' | 'ADR'
  tier: ConstraintTier
  title: string
  /** 프롬프트에 넣을 몇 줄 */
  lines: string[]
  /** 이 산출물을 인용할 때 쓸 수 있는 인용(기준선 항목 #n 포함) */
  citable: string[]
  /** ADR 기준선 예외가 덮는 기준선 항목 인용 */
  exceptionItems: string[]
}

export interface ConstraintSet {
  items: Constraint[]
  /** 길이 상한으로 뺀 수 */
  dropped: number
  /** 원칙 이름(`[번호] 이름`) — 요구사항 보완용, 고객사 원칙만 */
  clientPrincipleNames: string[]
  /** 요구사항 원칙의 승인된 대응 전략(061) — 프롬프트에 넣은 것만 */
  responses: RequirementResponseInput[]
  /** 길이 상한으로 뺀 대응 전략 수 */
  responsesDropped: number
}

/** 요구사항 원칙의 대응 전략(061). 사람이 정한 방향으로 제안 초안에 준다 */
export interface RequirementResponseInput {
  requirementId: string
  title: string
  citation: string
  goal: string
  strategies: { title: string; detail: string }[]
  tasks: { title: string; detail: string }[]
  risks: { risk: string; mitigation: string }[]
}

export const CONSTRAINT_LIMITS = {
  /** 종류·부문마다 읽을 최대 수 */
  perList: 100,
  /** 프롬프트 블록 최대 글자 */
  chars: 30_000,
  lineChars: 300,
  /** 대응 전략 블록: 요구사항 하나, 전체 */
  responseChars: 1_500,
  responsesChars: 20_000,
} as const

const TIER_ORDER: readonly ConstraintTier[] = ['client', 'division', 'common']
const COMMON = 'COMMON' as DivisionCode

const clip = (text: string, max: number = CONSTRAINT_LIMITS.lineChars) =>
  text.length > max ? `${text.slice(0, max)}…` : text

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && v.trim() !== '') : []

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

interface DigestContent {
  summary?: unknown
  body?: Record<string, unknown>
  items?: { citation: string; technology: string; level: string; versions?: string; sunsetOn?: string }[]
}

/** 산출물 요약 → 제약 몇 줄. 원칙: 진술·이렇게·하지 않는다, 기준선: 금지·퇴출 항목, ADR: 결정·예외 */
export function constraintLines(digest: Pick<ArtifactDigest, 'type' | 'content'>): string[] {
  const content = (digest.content ?? {}) as DigestContent
  const body = content.body ?? {}
  if (digest.type === 'PRN') {
    const statement = text(body['statement']) || text(content.summary)
    return [
      ...(statement ? [clip(statement)] : []),
      ...strings(body['dos']).map((d) => `이렇게 한다: ${clip(d)}`),
      ...strings(body['donts']).map((d) => `하지 않는다: ${clip(d)}`),
    ]
  }
  if (digest.type === 'BSL') {
    const retiring = (content.items ?? []).filter((i) => i.level === 'prohibited' || i.level === 'sunset')
    const standard = (content.items ?? []).filter((i) => i.level === 'standard')
    return [
      ...retiring.map(
        (i) =>
          `${i.level === 'prohibited' ? '금지' : '퇴출 예정'}: ${i.technology}${i.versions ? ` ${i.versions}` : ''}${i.sunsetOn ? ` (기한 ${i.sunsetOn})` : ''} ⟦${i.citation}⟧`,
      ),
      ...(standard.length > 0
        ? [`표준: ${standard.map((i) => `${i.technology}${i.versions ? ` ${i.versions}` : ''}`).join(', ')}`]
        : []),
    ]
  }
  // ADR
  const options = Array.isArray(body['options']) ? (body['options'] as { no?: number; name?: string }[]) : []
  const decision = body['decision'] as { optionNo?: number; rationale?: string } | null | undefined
  const chosen = decision ? options.find((o) => o.no === decision.optionNo) : undefined
  const exception = body['exception'] as { reason?: string } | null | undefined
  return [
    ...(chosen?.name
      ? [`결정: ${clip(chosen.name)}${decision?.rationale ? ` — ${clip(decision.rationale, 200)}` : ''}`]
      : []),
    ...(!chosen && text(content.summary) ? [clip(text(content.summary))] : []),
    ...(exception?.reason ? [`기준선 예외: ${clip(exception.reason, 200)}`] : []),
  ]
}

const pairs = <A extends string, B extends string>(value: unknown, a: A, b: B): Record<A | B, string>[] =>
  Array.isArray(value)
    ? value.flatMap((v: unknown) => {
        if (!v || typeof v !== 'object') return []
        const r = v as Record<string, unknown>
        const row = { [a]: text(r[a]), [b]: text(r[b]) } as Record<A | B, string>
        return row[a] || row[b] ? [row] : []
      })
    : []

/**
 * 원칙 요약 → 대응 전략(061). 이름이 `[번호]`로 시작하는 고객사 원칙에 대응 전략이 있을 때만.
 * 저장 시 요구사항 원칙이 아니면 지우므로 여기서는 이름 번호만 다시 읽는다
 */
export function responseInputOf(
  digest: Pick<ArtifactDigest, 'type' | 'content'>,
  meta: { citation: string; title: string; tier: ConstraintTier },
): RequirementResponseInput | null {
  if (digest.type !== 'PRN' || meta.tier !== 'client') return null
  const id = REQUIREMENT_ID_PATTERN.exec(meta.title.trim())?.[1]?.trim()
  if (!id) return null
  const raw = ((digest.content ?? {}) as DigestContent).body?.['response']
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const input: RequirementResponseInput = {
    requirementId: id,
    title: meta.title.trim().replace(REQUIREMENT_ID_PATTERN, '').trim() || id,
    citation: meta.citation,
    goal: text(r['goal']),
    strategies: pairs(r['strategies'], 'title', 'detail'),
    tasks: pairs(r['tasks'], 'title', 'detail'),
    risks: pairs(r['risks'], 'risk', 'mitigation'),
  }
  const empty = !input.goal && input.strategies.length + input.tasks.length + input.risks.length === 0
  return empty ? null : input
}

const joinPair = (a: string, b: string) => (a && b ? `${a}: ${b}` : a || b)

/** `<responses>` 블록. 요구사항마다 상한으로 자르고, 전체 상한을 넘으면 뒤의 것을 뺀다 */
export function renderResponses(
  items: readonly RequirementResponseInput[],
  limits: { each: number; total: number } = {
    each: CONSTRAINT_LIMITS.responseChars,
    total: CONSTRAINT_LIMITS.responsesChars,
  },
): { text: string; kept: RequirementResponseInput[]; dropped: number } {
  const blocks = items.map((r) => {
    const lines = [
      `## ${r.requirementId} ${r.title} ⟦${r.citation}⟧`,
      ...(r.goal ? [`목표: ${r.goal}`] : []),
      ...r.strategies.map((x) => `- 전략: ${joinPair(x.title, x.detail)}`),
      ...r.tasks.map((x) => `- Task: ${joinPair(x.title, x.detail)}`),
      ...r.risks.map((x) => `- 위험: ${x.risk || '(미기재)'} → 대응: ${x.mitigation || '(미기재)'}`),
    ]
    return { r, text: clip(lines.join('\n'), limits.each) }
  })
  const kept: typeof blocks = []
  let size = 0
  for (const block of blocks) {
    if (size + block.text.length + 2 > limits.total) break
    kept.push(block)
    size += block.text.length + 2
  }
  return {
    text: kept.length > 0 ? `<responses>\n${kept.map((b) => b.text).join('\n\n')}\n</responses>` : '',
    kept: kept.map((b) => b.r),
    dropped: blocks.length - kept.length,
  }
}

/** ADR 기준선 예외가 덮는 항목 인용(`BSL-…@vN #n`) */
export function exceptionItemsOf(digest: Pick<ArtifactDigest, 'type' | 'content'>): string[] {
  if (digest.type !== 'ADR') return []
  const body = ((digest.content ?? {}) as DigestContent).body ?? {}
  const exception = body['exception'] as { conflicts?: { citation?: unknown }[] } | null | undefined
  return (exception?.conflicts ?? []).flatMap((c) => (typeof c.citation === 'string' ? [c.citation] : []))
}

/** 프롬프트 블록. 상한을 넘으면 뒤 계층(공통 → 부문)부터 통째로 뺀다 */
export function renderConstraints(
  items: readonly Constraint[],
  maxChars: number = CONSTRAINT_LIMITS.chars,
): { text: string; kept: Constraint[]; dropped: number } {
  const ordered = [...items].sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier))
  const blocks = ordered.map((c) => ({
    c,
    text: [`⟦${c.citation}⟧ ${c.title}`, ...c.lines.map((l) => `  - ${l}`)].join('\n'),
  }))
  const kept: typeof blocks = []
  let size = 0
  for (const block of blocks) {
    if (size + block.text.length + 1 > maxChars) break
    kept.push(block)
    size += block.text.length + 1
  }
  const label: Record<ConstraintTier, string> = {
    client: '고객사',
    division: '부문',
    common: '전사 공통',
  }
  const sections = TIER_ORDER.flatMap((tier) => {
    const inTier = kept.filter((b) => b.c.tier === tier)
    return inTier.length > 0 ? [`## ${label[tier]}\n${inTier.map((b) => b.text).join('\n')}`] : []
  })
  return {
    text: `<constraints>\n${sections.join('\n\n')}\n</constraints>`,
    kept: kept.map((b) => b.c),
    dropped: blocks.length - kept.length,
  }
}

@Injectable()
export class ProposalConstraints {
  constructor(
    @Inject(ListArtifactsQuery) private readonly list: ListArtifactsQuery,
    @Inject(ArtifactDigests) private readonly digests: ArtifactDigests,
    @Inject(DivisionDirectory) private readonly divisions: DivisionDirectory,
  ) {}

  async collect(
    actor: Subject,
    target: { divisionCode: string; projectId: string; projectKey: string },
  ): Promise<ConstraintSet> {
    const clientId = await this.divisions.projectClientId(target.projectId)
    const found = new Map<
      string,
      { code: string; type: Constraint['type']; tier: ConstraintTier; title: string }
    >()
    for (const type of ['PRN', 'BSL', 'ADR'] as const) {
      const page = await this.list.execute(actor, {
        type,
        divisionAnyOf: [target.divisionCode as DivisionCode, COMMON],
        includeDeprecated: false,
        limit: CONSTRAINT_LIMITS.perList,
      })
      for (const item of page.items) {
        if (item.approvedVersionNo === null) continue
        const clientIds = item.clients.map((c) => c.id)
        // 다른 고객사 범위는 제약이 아니다(053 참고 사례)
        if (clientIds.length > 0 && (!clientId || !clientIds.includes(clientId))) continue
        // ADR·원칙(067)은 이 프로젝트 것이거나 프로젝트 없는 것만
        const projectKey = item.project ? `${item.project.division}/${item.project.code}` : null
        if ((type === 'ADR' || type === 'PRN') && projectKey && projectKey !== target.projectKey) continue
        const divisions = item.divisions.map((d) => d.code as string)
        const tier: ConstraintTier =
          clientIds.length > 0 || projectKey === target.projectKey
            ? 'client'
            : divisions.includes(target.divisionCode)
              ? 'division'
              : 'common'
        found.set(`${item.code}@v${item.approvedVersionNo}`, {
          code: item.code,
          type,
          tier,
          title: item.title,
        })
      }
    }
    const items: Constraint[] = []
    const responses: RequirementResponseInput[] = []
    for (const [citation, meta] of found) {
      const digest = await this.digests.digest(actor, citation)
      if (!digest) continue
      const response = responseInputOf(digest, { citation, title: meta.title, tier: meta.tier })
      if (response) responses.push(response)
      const lines = constraintLines(digest)
      const citable =
        digest.type === 'BSL'
          ? [citation, ...((digest.content as DigestContent).items ?? []).map((i) => i.citation)]
          : [citation]
      items.push({
        citation,
        type: meta.type,
        tier: meta.tier,
        title: meta.title,
        lines,
        citable,
        exceptionItems: exceptionItemsOf(digest),
      })
    }
    const rendered = renderConstraints(items)
    const keptResponses = renderResponses(responses)
    return {
      responses: keptResponses.kept,
      responsesDropped: keptResponses.dropped,
      items: rendered.kept,
      dropped: rendered.dropped,
      clientPrincipleNames: rendered.kept
        .filter((c) => c.type === 'PRN' && c.tier === 'client')
        .map((c) => c.title),
    }
  }
}

/** 인용 검증의 seen: 서버가 준 제약은 모델이 도구로 보지 않아도 본 것이다 */
export function constraintSeen(set: Pick<ConstraintSet, 'items'>): Set<string> {
  return new Set(set.items.flatMap((c) => c.citable.map(citationBase)))
}
