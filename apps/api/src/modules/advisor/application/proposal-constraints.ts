import { Inject, Injectable } from '@nestjs/common'
import type { DivisionCode, Subject } from '../../../shared/authz/index.js'
import { ListArtifactsQuery } from '../../artifacts/index.js'
import { DivisionDirectory } from '../infrastructure/division-directory.js'
import { type ArtifactDigest, ArtifactDigests } from './artifact-digest.js'
import { citationBase } from './tools/tool-kit.js'

/**
 * 054 제안 초안의 제약 목록. 모델이 찾게 두지 않고 서버가 모아 프롬프트에 넣는다(빠지면 안 되므로).
 * 승인본만, 요청자 권한으로. 순서는 고객사 → 부문 → 전사 공통, 넘치면 공통부터 줄인다.
 * 다른 고객사 범위 산출물과 다른 프로젝트의 ADR은 제약이 아니다(참고 사례는 도구로 찾는다).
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
}

export const CONSTRAINT_LIMITS = {
  /** 종류·부문마다 읽을 최대 수 */
  perList: 100,
  /** 프롬프트 블록 최대 글자 */
  chars: 30_000,
  lineChars: 300,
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
        // ADR은 이 프로젝트 것이거나 프로젝트 없는 부문 결정만
        const projectKey = item.project ? `${item.project.division}/${item.project.code}` : null
        if (type === 'ADR' && projectKey && projectKey !== target.projectKey) continue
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
    for (const [citation, meta] of found) {
      const digest = await this.digests.digest(actor, citation)
      if (!digest) continue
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
    return {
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
