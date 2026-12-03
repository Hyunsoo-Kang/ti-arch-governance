import { Inject, Injectable } from '@nestjs/common'
import { areasOf, authorizeAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { GetArtifactQuery, parseItemCitation } from '../../artifacts/index.js'
import { isProposer } from '../../decisions/index.js'
import {
  allClaims,
  noVerifiedGrounds,
  type Section,
  SECTIONS,
  type StoredAdvice,
  type StoredClaim,
} from '../domain/advice.js'
import { emptyRedactions, type Redactions } from '../domain/redaction.js'
import type { ActionName } from '../domain/surface/catalog.js'
import type { Component } from '../domain/surface/component.js'
import { defaultLayout } from '../domain/surface/default-layout.js'
import { type FallbackReason, forViewer, surfaceData, surfaceMessages } from '../domain/surface/view.js'
import { displayId, isStalled, type RequestStatus } from '../domain/request.js'
import { AdvisorStore, type RequestRow, requestSelect } from '../infrastructure/advisor.store.js'
import { kstDayStart } from '../domain/quota.js'
import type { Prisma } from '../../../generated/prisma/client.js'
import { AttachmentsService } from './attachments.service.js'
import { supportSummary, supportView } from './claim-support.js'
import { RequestService } from './request.service.js'
import { citationBase } from './tools/tool-kit.js'

export interface ClaimView extends Omit<StoredClaim, 'citations' | 'support'> {
  citations: {
    ref: string
    verdict: 'verified' | 'superseded'
    currentVersionNo: number | null
    title: string | null
    support: number | null
  }[]
  support: ReturnType<typeof supportView>
  removedCount: number
  /** 근거 산출물이 그사이 개정·폐기됨(US1-5) */
  changedSince: boolean
}

/** 요청 상세·조사 기록(contracts/openapi.yaml AiRequest·ToolCall) */
@Injectable()
export class RequestQueries {
  constructor(
    @Inject(AdvisorStore) private readonly store: AdvisorStore,
    @Inject(RequestService) private readonly requests: RequestService,
    @Inject(Database) private readonly db: Database,
    @Inject(AttachmentsService) private readonly attachments: AttachmentsService,
    @Inject(GetArtifactQuery) private readonly artifacts: GetArtifactQuery,
  ) {}

  async detail(actor: Subject, id: string) {
    const request = await this.visible(actor, id)
    const auditor = authorizeAdmin(actor, 'audit.read')
    const advice = request.advice ? (request.advice.body as unknown as StoredAdvice) : null
    const changed = advice ? await this.changedBases(advice) : new Set<string>()
    const calls = await this.db.client.aiToolCall.findMany({
      where: { requestId: id },
      orderBy: { seq: 'desc' },
      select: { tool: true, returnedCitations: true },
    })
    const examined = new Set(calls.flatMap((c) => c.returnedCitations)).size
    const adviceView =
      advice && request.advice
        ? {
            summary: advice.summary,
            scopeNote: advice.scopeNote,
            noVerifiedGrounds: noVerifiedGrounds(advice),
            citationTotal: request.advice.citationTotal,
            citationVerified: request.advice.citationVerified,
            citationRemoved: request.advice.citationRemoved,
            support: supportSummary(allClaims(advice).map((c) => c.support)),
            sections: Object.fromEntries(
              SECTIONS.map((s) => [s, advice.sections[s].map((c) => this.claimView(c, changed, auditor))]),
            ) as Record<Section, (ClaimView & { removed?: unknown })[]>,
          }
        : null
    return {
      ...this.summary(request),
      failure: request.failure,
      progress: { toolCalls: request.toolCallCount, examined, lastTool: calls[0]?.tool ?? null },
      proposedScope: request.proposedScope as Record<string, unknown> | null,
      areas: request.areas,
      requirement: request.requirementText,
      redactions: { ...emptyRedactions(), ...(request.redactions as Partial<Redactions>) },
      system: request.system,
      attachments: await this.attachments.views(id),
      target: request.targetVersion
        ? `${request.targetVersion.artifact.code}@v${request.targetVersion.versionNo}`
        : null,
      findings: (await this.store.findings(id)).map((f) => ({
        seq: f.seq,
        category: f.category,
        source: f.source,
        location: f.location,
        message: f.message,
        citations: (f.citations as { ref: string; verdict: string; title?: string }[])
          .filter((c) => c.verdict !== 'removed')
          .map((c) => ({ ref: c.ref, verdict: c.verdict, title: c.title ?? null })),
        suggestedGround: f.suggestedGround,
        resolution: f.resolution,
      })),
      providerNote: request.fallbackUsed ? 'fallback' : null,
      limitReached: request.limitReached,
      excludedByPolicy: request.excludedByPolicy,
      groundsAsOf: request.groundsAsOf?.toISOString() ?? null,
      regenerateOf: request.regenerateOfId,
      feedbackComment: request.feedbackComment,
      advice: adviceView,
      surface:
        adviceView && request.kind === 'advice' && request.status === 'completed'
          ? await this.surface(actor, request, adviceView)
          : null,
    }
  }

  /**
   * 결과 화면(009 FR-012): 저장된 AI 배치, 없거나 fallback이면 기본 배치. 내용은 지금 조회한 권고(R5)이고
   * 동작 버튼은 보는 사람 권한으로 다시 거른다(FR-013·FR-014).
   */
  private async surface(
    actor: Subject,
    request: RequestRow,
    advice: {
      summary: string
      scopeNote: string | null
      citationTotal: number
      citationVerified: number
      citationRemoved: number
      sections: Record<Section, ClaimView[]>
    },
  ) {
    const data = surfaceData(advice, {
      total: advice.citationTotal,
      verified: advice.citationVerified,
      removed: advice.citationRemoved,
    })
    const row = await this.store.surface(request.id)
    const reason: FallbackReason | null = row ? (row.fallbackReason ?? null) : 'legacy'
    const components = row && !reason ? (row.components as unknown as Component[]) : defaultLayout(data)
    return surfaceMessages(
      request.id,
      forViewer(components, (a) => this.can(actor, request, a)),
      data,
      {
        fallback: reason !== null,
        fallbackReason: reason,
      },
    )
  }

  /** 결과 화면 동작 권한. 반영 API(applications)가 요청자만 받으므로 모두 요청자 기준 */
  private can(actor: Subject, request: RequestRow, action: ActionName): boolean {
    if (request.requesterId !== actor.userId) return false
    if (action === 'open_adr_draft') return areasOf(actor).length > 0 || isProposer(actor)
    return true
  }

  /** 이력(FR-020): 본인 것만. requesterId는 audit.read만 */
  async list(
    actor: Subject,
    filter: {
      kind?: 'advice' | 'draft_check' | undefined
      status?: string | undefined
      feedback?: 'helpful' | 'not_helpful' | 'none' | undefined
      q?: string | undefined
      requesterId?: string | undefined
      page: number
      limit: number
    },
  ) {
    if (filter.requesterId && filter.requesterId !== actor.userId && !authorizeAdmin(actor, 'audit.read'))
      throw new DomainError('forbidden', '다른 사람의 이력은 감사 권한이 필요함')
    const q = filter.q?.trim()
    const where: Prisma.AiRequestWhereInput = {
      requesterId: filter.requesterId ?? actor.userId,
      ...(filter.kind ? { kind: filter.kind } : {}),
      ...(filter.status ? { status: filter.status as RequestStatus } : {}),
      ...(filter.feedback === 'none'
        ? { feedback: null }
        : filter.feedback
          ? { feedback: filter.feedback }
          : {}),
      ...(q
        ? {
            OR: [
              { requirementText: { contains: q, mode: 'insensitive' } },
              { project: { name: { contains: q, mode: 'insensitive' } } },
              { division: { name: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    }
    const [total, rows, used, settings] = await Promise.all([
      this.db.client.aiRequest.count({ where }),
      this.db.client.aiRequest.findMany({
        where,
        select: requestSelect,
        orderBy: { createdAt: 'desc' },
        skip: (filter.page - 1) * filter.limit,
        take: filter.limit,
      }),
      this.store.countSince(actor.userId, kstDayStart(new Date())),
      this.store.settings(),
    ])
    return {
      items: rows.map((r) => this.summary(r)),
      total,
      page: filter.page,
      limit: filter.limit,
      todayUsed: used,
      dailyLimit: settings.dailyLimit,
    }
  }

  /** 초안의 마지막 점검(FR-015, US4-4): 초안을 볼 수 있는 사람 */
  async lastCheck(actor: Subject, code: string, versionNo: number) {
    const detail = await this.artifacts.execute(actor, code)
    if (!detail.versions.some((v) => v.versionNo === versionNo))
      throw new DomainError('not-found', '버전 없음')
    const row = await this.db.client.artifactVersion.findFirst({
      where: { versionNo, artifact: { code } },
      select: { id: true },
    })
    const last = row ? await this.store.lastCheck(row.id) : null
    return {
      requestId: last?.id ?? null,
      checkedAt: last?.finishedAt?.toISOString() ?? null,
      openFindings: last?.findings.length ?? 0,
    }
  }

  async trace(actor: Subject, id: string) {
    await this.visible(actor, id)
    const rows = await this.store.toolCalls(id)
    return rows.map((r) => ({
      seq: r.seq,
      phase: r.phase,
      tool: r.tool,
      args: r.args,
      returnedCitations: r.returnedCitations,
      excludedByPolicy: r.excludedByPolicy,
      truncated: r.truncated,
      durationMs: r.durationMs,
      error: r.error,
    }))
  }

  summary(request: RequestRow) {
    const total = request.advice?.citationTotal ?? 0
    return {
      id: request.id,
      displayId: displayId(request.id),
      kind: request.kind,
      status: request.status,
      excerpt: request.requirementText.slice(0, 120),
      division: request.division?.code ?? null,
      project: request.project
        ? {
            id: request.project.id,
            code: request.project.code,
            name: request.project.name,
            division: request.project.division.code,
            status: request.project.status,
          }
        : null,
      verifiedRate: request.advice && total > 0 ? request.advice.citationVerified / total : null,
      feedback: request.feedback,
      createdAt: request.createdAt.toISOString(),
    }
  }

  /** 볼 수 있는 요청. 멈춘 실행은 여기서 failed(timeout)로 바꾼다(research R3) */
  async visible(actor: Subject, id: string): Promise<RequestRow> {
    let request = await this.store.get(id)
    if (!request || !this.requests.canView(actor, request)) throw new DomainError('not-found', '요청 없음')
    if (isStalled(request.status, request.lastProgressAt, new Date())) {
      await this.store.fail(id, 'timeout')
      request = (await this.store.get(id)) ?? request
    }
    return request
  }

  private claimView(
    claim: StoredClaim,
    changed: ReadonlySet<string>,
    auditor: boolean,
  ): ClaimView & { removed?: unknown } {
    const shown = claim.citations.filter((c) => c.verdict !== 'removed')
    return {
      ...claim,
      citations: shown.map((c) => ({
        ref: c.ref,
        verdict: c.verdict as 'verified' | 'superseded',
        currentVersionNo: c.currentVersionNo ?? null,
        title: c.title ?? null,
        support: c.support ?? null,
      })),
      support: supportView(claim.support),
      removedCount: claim.citations.length - shown.length,
      changedSince: shown.some((c) => changed.has(citationBase(c.ref))),
      ...(auditor
        ? {
            removed: claim.citations
              .filter((c) => c.verdict === 'removed')
              .map((c) => ({ ref: c.ref, reason: c.removedReason ?? null })),
          }
        : {}),
    }
  }

  /** 저장 뒤 현재 승인 버전이 바뀌었거나 폐기된 근거 */
  private async changedBases(advice: StoredAdvice): Promise<Set<string>> {
    const bases = new Map<string, number>()
    for (const c of allClaims(advice).flatMap((x) => x.citations))
      if (c.verdict === 'verified') {
        const parsed = parseItemCitation(c.ref)
        if (parsed) bases.set(parsed.code, parsed.versionNo)
      }
    if (bases.size === 0) return new Set()
    const rows = await this.db.client.artifact.findMany({
      where: { code: { in: [...bases.keys()] } },
      select: { code: true, approvedVersionNo: true, lifecycle: true },
    })
    return new Set(
      rows
        .filter((r) => r.lifecycle !== 'active' || r.approvedVersionNo !== bases.get(r.code))
        .map((r) => `${r.code}@v${bases.get(r.code) ?? 0}`),
    )
  }
}
