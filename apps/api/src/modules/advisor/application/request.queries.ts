import { readList } from '../../../shared/json/stored.js'
import { Inject, Injectable } from '@nestjs/common'
import { authorizeAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ArtifactReader, GetArtifactQuery, parseItemCitation } from '../../artifacts/index.js'
import { canStartAdr } from '../../decisions/index.js'
import { adviceStage, allClaims, type StoredAdvice } from '../domain/advice.js'
import { kstDayStart } from '../domain/quota.js'
import { displayId, type FeedbackRating, type RequestKind, type RequestStatus } from '../domain/request.js'
import { ACTIONS, type ActionName } from '../domain/surface/catalog.js'
import type { Component } from '../domain/surface/component.js'
import { defaultLayout } from '../domain/surface/default-layout.js'
import { type FallbackReason, forViewer, surfaceData, surfaceMessages } from '../domain/surface/view.js'
import { AdviceStore } from '../infrastructure/advice.store.js'
import { AiSettingsStore } from '../infrastructure/ai-settings.store.js'
import type { RequestRecord } from '../domain/request-record.js'
import { RequestStore } from '../infrastructure/request.store.js'
import { ProposalStore } from '../infrastructure/proposal.store.js'
import { ProposalFollowupStore } from '../infrastructure/proposal-followup.store.js'
import { AttachmentsService } from './attachments.service.js'
import { RequestAccess } from './request-access.js'
import {
  type AdviceView,
  adviceView,
  findingView,
  type RequestSummary,
  requestSummary,
  storedAdvice,
  storedRedactions,
  targetRef,
  toolCallView,
} from './request.views.js'

export interface RequestListFilter {
  kind?: RequestKind | undefined
  status?: RequestStatus | undefined
  feedback?: FeedbackRating | 'none' | undefined
  q?: string | undefined
  requesterId?: string | undefined
  page: number
  limit: number
}

/** 요청 상세·조사 기록(contracts/openapi.yaml AiRequest·ToolCall) */
@Injectable()
export class RequestQueries {
  constructor(
    @Inject(RequestStore) private readonly store: RequestStore,
    @Inject(AdviceStore) private readonly results: AdviceStore,
    @Inject(ProposalStore) private readonly proposals: ProposalStore,
    @Inject(ProposalFollowupStore) private readonly followups: ProposalFollowupStore,
    @Inject(AiSettingsStore) private readonly settings: AiSettingsStore,
    @Inject(RequestAccess) private readonly access: RequestAccess,
    @Inject(AttachmentsService) private readonly attachments: AttachmentsService,
    @Inject(GetArtifactQuery) private readonly artifacts: GetArtifactQuery,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
  ) {}

  async detail(actor: Subject, id: string) {
    const request = await this.access.visible(actor, id)
    const advice = await this.adviceOf(request, authorizeAdmin(actor, 'audit.read'))
    const progress = await this.store.progress(id)
    const proposal =
      request.kind === 'proposal' && request.status === 'completed'
        ? ((await this.proposals.citationCounts([id])).get(id) ?? { total: 0, verified: 0 })
        : undefined
    return {
      ...requestSummary(request, proposal),
      failure: request.failure,
      progress: { toolCalls: request.toolCallCount, ...progress },
      proposedScope: request.proposedScope,
      areas: request.areas,
      requirement: request.requirementText,
      redactions: storedRedactions(request),
      system: request.system,
      systems: request.systems,
      basedOn: request.basedOn ? { id: request.basedOn.id, displayId: displayId(request.basedOn.id) } : null,
      continuations: (await this.store.continuations(id)).map((c) => ({
        id: c.id,
        displayId: displayId(c.id),
        status: c.status,
        createdAt: c.createdAt.toISOString(),
      })),
      attachments: await this.attachments.views(id),
      target: targetRef(request),
      findings: (await this.results.findings(id)).map(findingView),
      providerNote: request.fallbackUsed ? 'fallback' : null,
      limitReached: request.limitReached,
      excludedByPolicy: request.excludedByPolicy,
      groundsAsOf: request.groundsAsOf?.toISOString() ?? null,
      regenerateOf: request.regenerateOfId,
      feedbackComment: request.feedbackComment,
      advice,
      surface:
        advice && request.kind === 'advice' && request.status === 'completed'
          ? await this.surface(actor, request, advice)
          : null,
      actions: ACTIONS.filter((a) => this.can(actor, request, a)),
    }
  }

  /**
   * 채팅 맥락(047): 볼 수 있는 완료된 권고의 머리와 내용. 감사자라도 지운 인용은 싣지 않는다(모델 입력).
   * 권고가 없으면(진행 중·실패) null
   */
  async forChat(actor: Subject, id: string): Promise<{ request: RequestSummary; advice: AdviceView } | null> {
    const request = await this.access.visible(actor, id)
    const advice = await this.adviceOf(request, false)
    return advice ? { request: requestSummary(request), advice } : null
  }

  /**
   * 채팅 맥락(054): 볼 수 있는 완료된 제안 초안. 장은 마지막으로 쓸 수 있는 판만, 지운 인용은 싣지 않는다.
   * 제안 초안이 아니거나 아직 결과가 없으면 null
   */
  async proposalForChat(actor: Subject, id: string) {
    const request = await this.access.proposal(actor, id)
    if (request.status !== 'completed') return null
    const [proposal, sections, counts, items, releases] = await Promise.all([
      this.proposals.get(id),
      this.proposals.readySections(id),
      this.proposals.citationCounts([id]),
      this.followups.items(id),
      this.followups.releases(id),
    ])
    if (!proposal?.outline) return null
    return {
      request: requestSummary(request, counts.get(id) ?? { total: 0, verified: 0 }),
      strategyNote: proposal.strategyNote,
      outline: proposal.outline,
      sections: sections.map((s) => ({
        key: s.key,
        title: s.title,
        body: s.body,
        citations: s.citations.filter((c) => c.verdict !== 'removed'),
      })),
      matrix: proposal.matrix,
      findings: proposal.findings,
      items: items.map((i) => ({ key: i.key, status: i.status, content: i.content })),
      latestRelease: releases[0]
        ? { number: releases[0].number, createdAt: releases[0].createdAt.toISOString() }
        : null,
    }
  }

  /** 이력(FR-020): 본인 것만. requesterId는 audit.read만 */
  async list(actor: Subject, filter: RequestListFilter) {
    const { requesterId, page, limit, ...rest } = filter
    if (requesterId && requesterId !== actor.userId && !authorizeAdmin(actor, 'audit.read'))
      throw new DomainError('forbidden', '다른 사람의 이력은 감사 권한이 필요함')
    const [[total, rows], used, settings] = await Promise.all([
      this.store.page(
        { ...rest, requesterId: requesterId ?? actor.userId },
        { skip: (page - 1) * limit, take: limit },
      ),
      this.store.countSince(actor.userId, kstDayStart(new Date())),
      this.settings.read(),
    ])
    const proposalIds = rows.filter((r) => r.kind === 'proposal' && r.status === 'completed').map((r) => r.id)
    const counts = await this.proposals.citationCounts(proposalIds)
    return {
      items: rows.map((r) =>
        requestSummary(
          r,
          proposalIds.includes(r.id) ? (counts.get(r.id) ?? { total: 0, verified: 0 }) : undefined,
        ),
      ),
      total,
      page,
      limit,
      todayUsed: used,
      dailyLimit: settings.dailyLimit,
    }
  }

  /** 초안의 마지막 점검(FR-015, US4-4): 초안을 볼 수 있는 사람 */
  async lastCheck(actor: Subject, code: string, versionNo: number) {
    const detail = await this.artifacts.execute(actor, code)
    if (!detail.versions.some((v) => v.versionNo === versionNo))
      throw new DomainError('not-found', '버전 없음')
    const versionId = await this.reader.versionId(code, versionNo)
    const last = versionId ? await this.results.lastCheck(versionId) : null
    return {
      requestId: last?.requestId ?? null,
      checkedAt: last?.finishedAt?.toISOString() ?? null,
      openFindings: last?.openFindings ?? 0,
    }
  }

  async trace(actor: Subject, id: string) {
    await this.access.visible(actor, id)
    return (await this.store.toolCalls(id)).map(toolCallView)
  }

  private async adviceOf(request: RequestRecord, auditor: boolean): Promise<AdviceView | null> {
    const advice = storedAdvice(request)
    if (!advice || !request.advice) return null
    return adviceView(
      advice,
      request.advice,
      await this.changedBases(advice),
      auditor,
      request.basedOn?.advice ?? null,
    )
  }

  /**
   * 결과 화면(009 FR-012): 저장된 AI 배치, 없거나 fallback이면 기본 배치. 내용은 지금 조회한 권고(R5)이고
   * 동작 버튼은 보는 사람 권한으로 다시 거른다(FR-013·FR-014).
   */
  private async surface(actor: Subject, request: RequestRecord, advice: AdviceView) {
    const data = surfaceData(advice, {
      total: advice.citationTotal,
      verified: advice.citationVerified,
      removed: advice.citationRemoved,
    })
    const row = await this.results.surface(request.id)
    const reason: FallbackReason | null = row ? (row.fallbackReason ?? null) : 'legacy'
    const components =
      row && !reason
        ? readList<Component>(row.components, '화면 구성')
        : defaultLayout(data, adviceStage(request.stage))
    return surfaceMessages(
      request.id,
      forViewer(components, (a) => this.can(actor, request, a)),
      data,
      { fallback: reason !== null, fallbackReason: reason },
    )
  }

  /** 결과 화면 동작 권한. 반영 API(applications)가 요청자만 받으므로 모두 요청자 기준 */
  private can(actor: Subject, request: RequestRecord, action: ActionName): boolean {
    if (request.requesterId !== actor.userId) return false
    switch (action) {
      case 'open_adr_draft':
        return canStartAdr(actor)
      case 'add_ground':
      case 'regenerate':
      case 'feedback':
        return true
      default: {
        const unknown: never = action
        return unknown
      }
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
    const rows = await this.reader.approvedVersionNos([...bases.keys()])
    return new Set(
      rows
        .filter((r) => r.lifecycle !== 'active' || r.approvedVersionNo !== bases.get(r.code))
        .map((r) => `${r.code}@v${bases.get(r.code) ?? 0}`),
    )
  }
}
