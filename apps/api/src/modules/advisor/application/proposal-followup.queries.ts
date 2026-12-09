import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { isUniqueViolation } from '../../../shared/prisma/errors.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { MAX_SECTION_REVISIONS, type StoredOutline } from '../domain/proposal.js'
import {
  applyLabel,
  compareReleases,
  contentMax,
  FOLLOWUP_LIMITS,
  followupInstruction,
  type ItemStatus,
  kindOfKey,
  needsContent,
  type ReleaseSide,
  releaseWarnings,
  statusesOf,
  warningTotal,
} from '../domain/proposal-followup.js'
import { kstDayStart } from '../domain/quota.js'
import type { RequestRecord } from '../domain/request-record.js'
import { AiSettingsStore } from '../infrastructure/ai-settings.store.js'
import { ProposalFollowupStore, type ReleaseRecord } from '../infrastructure/proposal-followup.store.js'
import { ProposalStore } from '../infrastructure/proposal.store.js'
import { type ItemView, itemViews, releaseItemsOf, releaseSummary } from './proposal-followup.views.js'
import { AgentRunner } from './agent-runner.js'
import type { DocumentUse } from './proposal-documents.js'
import { ProposalDocuments } from './proposal-documents.js'
import {
  ADVISOR_MODEL,
  type AdvisorModel,
  assertAiAvailable,
  BACKGROUND_RUNNER,
  type BackgroundRunner,
} from './ports.js'
import { RequestAccess } from './request-access.js'

export interface ItemInput {
  status: ItemStatus
  content?: string | null | undefined
  documentId?: string | null | undefined
  note?: string | null | undefined
}

/** 056 제안 초안 팔로업: 가정·질문 상태, 변경 반영, 회의록에서 찾기, 확정판·비교 */
@Injectable()
export class ProposalFollowupQueries {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(ProposalStore) private readonly store: ProposalStore,
    @Inject(ProposalFollowupStore) private readonly followups: ProposalFollowupStore,
    @Inject(RequestAccess) private readonly access: RequestAccess,
    @Inject(AiSettingsStore) private readonly settings: AiSettingsStore,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(AgentRunner) private readonly runner: AgentRunner,
    @Inject(BACKGROUND_RUNNER) private readonly background: BackgroundRunner,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(ProposalDocuments) private readonly documents: ProposalDocuments,
  ) {}

  /** 고칠 수 있는 완료된 제안 초안과 골격 */
  private async writable(
    actor: Subject,
    id: string,
  ): Promise<{ request: RequestRecord; outline: StoredOutline }> {
    const request = await this.access.proposal(actor, id)
    if (request.status !== 'completed')
      throw new DomainError('conflict', '제안 초안이 아직 끝나지 않았습니다')
    if (!request.projectId || !(await this.access.canWriteProposal(actor, request.projectId)))
      throw new DomainError('forbidden', '이 제안 초안을 고칠 권한 없음')
    const outline = (await this.store.get(id))?.outline
    if (!outline) throw new DomainError('conflict', '제안 골격이 없습니다')
    return { request, outline }
  }

  private async current(id: string, outline: StoredOutline) {
    const [items, ready, latest] = await Promise.all([
      this.followups.items(id),
      this.store.readySections(id),
      this.store.latestSections(id),
    ])
    return { items, ready, latest, views: itemViews(outline, items, ready) }
  }

  async updateItem(actor: Subject, id: string, key: string, input: ItemInput): Promise<ItemView> {
    const { request, outline } = await this.writable(actor, id)
    const kind = kindOfKey(key)
    const exists =
      kind === 'assumption'
        ? outline.assumptions.some((a) => a.key === key)
        : outline.questions.some((q) => q.key === key)
    if (!kind || !exists) throw new DomainError('not-found', '가정·질문 없음')
    if (!statusesOf(kind).includes(input.status))
      throw invalidField(
        'status',
        kind === 'assumption' ? '가정에 쓸 수 없는 상태입니다' : '질문에 쓸 수 없는 상태입니다',
      )
    const content = input.content?.trim() || null
    if (needsContent(input.status) && !content)
      throw invalidField(
        'content',
        input.status === 'answered'
          ? '고객 답을 적어 주세요'
          : input.status === 'changed'
            ? '바뀐 내용을 적어 주세요'
            : '틀린 이유를 적어 주세요',
      )
    if (content && content.length > contentMax(kind))
      throw invalidField('content', `${contentMax(kind).toLocaleString()}자까지입니다`)
    const note = input.note?.trim() || null
    if (note && note.length > FOLLOWUP_LIMITS.note)
      throw invalidField('note', `메모는 ${FOLLOWUP_LIMITS.note}자까지입니다`)
    const documentId = input.documentId ?? null
    if (documentId) {
      const doc = await this.db.client.projectDocument.findUnique({
        where: { id: documentId },
        select: { projectId: true, archivedAt: true },
      })
      if (!doc || doc.projectId !== request.projectId || doc.archivedAt)
        throw invalidField('documentId', '이 프로젝트의 문서가 아닙니다')
    }
    const { before } = await this.followups.upsertItem(id, {
      key,
      kind,
      status: input.status,
      // 내용이 필요 없는 상태(확인됨·해당 없음·미확인)는 내용을 남기지 않는다
      content: needsContent(input.status) ? content : null,
      documentId,
      note,
      updatedBy: actor.userId,
    })
    await this.audit.record({
      action: 'proposal.item_updated',
      targetType: 'ai_request',
      targetId: id,
      // 내용·답 본문은 고객 기밀이라 남기지 않는다
      before: { key, status: before?.status ?? 'open' },
      after: { key, status: input.status, documentId },
    })
    const { views } = await this.current(id, outline)
    const view = views.find((v) => v.key === key)
    if (!view) throw new DomainError('not-found', '가정·질문 없음')
    return view
  }

  /** 반영 대기 항목과 항목별 영향 장, 고를 수 있는 장 */
  async applyPreview(actor: Subject, id: string) {
    const request = await this.access.proposal(actor, id)
    const outline = (await this.store.get(request.id))?.outline
    if (!outline) throw new DomainError('conflict', '제안 골격이 없습니다')
    const { views, ready, latest } = await this.current(id, outline)
    const items = views.filter((v) => v.pending)
    return {
      items: items.map((v) => ({
        key: v.key,
        kind: v.kind,
        text: v.text,
        status: v.status,
        content: v.content,
        sections: v.sections,
      })),
      suggested: [...new Set(items.flatMap((v) => v.sections))],
      sections: ready.map((s) => ({ key: s.key, title: s.title })),
      writing: latest.some((s) => s.status === 'writing'),
    }
  }

  async apply(
    actor: Subject,
    id: string,
    input: { sections: string[]; instruction?: string | null | undefined },
  ) {
    const { outline } = await this.writable(actor, id)
    assertAiAvailable(await this.settings.read(), this.model)
    const { views, ready, latest } = await this.current(id, outline)
    if (latest.some((s) => s.status === 'writing'))
      throw new DomainError('conflict', '쓰는 중인 장이 있습니다. 끝난 뒤 반영해 주세요')
    const items = views.filter((v) => v.pending)
    if (items.length === 0) throw new DomainError('conflict', '반영할 항목이 없습니다')
    const keys = [...new Set(input.sections)]
    const known = new Set(ready.map((s) => s.key))
    if (keys.some((k) => !known.has(k))) throw invalidField('sections', '없는 장이 있습니다')
    if (keys.length > FOLLOWUP_LIMITS.applySections)
      throw invalidField('sections', `한 번에 ${FOLLOWUP_LIMITS.applySections}장까지 다시 씁니다`)
    const extra = input.instruction?.trim() || null
    if (extra && extra.length > FOLLOWUP_LIMITS.instruction)
      throw invalidField('instruction', `지시는 ${FOLLOWUP_LIMITS.instruction}자까지입니다`)
    for (const key of keys)
      if ((latest.find((s) => s.key === key)?.revision ?? 0) >= MAX_SECTION_REVISIONS)
        throw invalidField('sections', `한 장은 ${MAX_SECTION_REVISIONS}번까지 다시 쓸 수 있습니다`)
    const snapshot = items.map((v) => ({
      key: v.key,
      status: v.status,
      content: v.content,
      sections: v.sections,
    }))

    if (keys.length === 0) {
      // 다시 쓸 장이 없으면 기댄 장이 없는 항목만 반영됨으로
      const free = snapshot.filter((i) => i.sections.length === 0)
      if (free.length === 0) throw invalidField('sections', '다시 쓸 장을 하나 이상 골라 주세요')
      await this.followups.markApplied(id, free)
      await this.audit.record({
        action: 'proposal.followup_applied',
        targetType: 'ai_request',
        targetId: id,
        after: { items: free.map((i) => i.key), sections: [] },
      })
      return { items: free.map((i) => i.key), sections: [] as { key: string; revision: number }[] }
    }

    const opened: { id: string; key: string; revision: number; instruction: string }[] = []
    for (const key of keys) {
      const current = latest.find((s) => s.key === key)
      // 이 장에 걸린 항목. 사람이 더한 장(걸린 항목 없음)은 반영 대기 전체를 준다
      const linked = items.filter((v) => v.sections.includes(key))
      const label = applyLabel(
        (linked.length ? linked : items).map((v) => v.key),
        extra,
      )
      try {
        const section = await this.store.openSection({
          requestId: id,
          key,
          position: current?.position ?? 0,
          title: current?.title ?? key,
          createdBy: actor.userId,
          instruction: label,
        })
        opened.push({
          id: section.id,
          key,
          revision: section.revision,
          instruction: followupInstruction(outline, linked.length ? linked : items, extra),
        })
      } catch (error) {
        for (const o of opened) await this.store.failSection(o.id, '반영을 시작하지 못했다')
        if (isUniqueViolation(error)) throw new DomainError('conflict', '이 장을 이미 쓰고 있습니다')
        throw error
      }
    }
    await this.audit.record({
      action: 'proposal.followup_applied',
      targetType: 'ai_request',
      targetId: id,
      after: {
        items: snapshot.map((i) => i.key),
        sections: opened.map((o) => ({ key: o.key, revision: o.revision })),
      },
    })
    this.background.run(`proposal ${id} followup`, () =>
      this.runner
        .applyFollowup(id, actor.userId, {
          sections: opened.map((o) => ({ id: o.id, key: o.key, instruction: o.instruction })),
          items: snapshot,
        })
        .then(() => undefined),
    )
    return {
      items: snapshot.map((i) => i.key),
      sections: opened.map((o) => ({ key: o.key, revision: o.revision })),
    }
  }

  /** 회의록에서 찾기: 후보만 돌려주고 저장하지 않는다. 요청마다 KST 하루 20회 */
  async suggest(actor: Subject, id: string, document: DocumentUse) {
    const { request, outline } = await this.writable(actor, id)
    assertAiAvailable(await this.settings.read(), this.model)
    const used = await this.db.client.auditEntry.count({
      where: {
        action: 'proposal.followup_suggested',
        targetId: id,
        occurredAt: { gte: kstDayStart(new Date()) },
      },
    })
    if (used >= FOLLOWUP_LIMITS.suggestPerDay)
      throw new DomainError(
        'rate-limited',
        `회의록에서 찾기는 하루 ${FOLLOWUP_LIMITS.suggestPerDay}번까지입니다`,
      )
    const read = await this.documents.readOne(request.projectId ?? '', document)
    const { views } = await this.current(id, outline)
    const open = views.filter((v) => v.status === 'open').map((v) => ({ key: v.key, text: v.text }))
    await this.audit.record({
      action: 'project_document.sent_to_ai',
      targetType: 'project_document',
      targetId: read.document.documentId,
      after: {
        requestId: id,
        revision: read.document.revision,
        sendMode: read.document.sendMode,
        purpose: 'followup',
      },
    })
    await this.audit.record({
      action: 'proposal.followup_suggested',
      targetType: 'ai_request',
      targetId: id,
      after: { documentId: read.document.documentId, revision: read.document.revision },
    })
    const suggestions = await this.runner.suggestFollowup(id, actor.userId, {
      parts: read.parts,
      pageCount: read.pageCount,
      open,
    })
    const text = new Map(views.map((v) => [v.key, v.text]))
    return {
      document: { id: read.document.documentId, title: read.document.title },
      suggestions: suggestions.map((s) => ({
        key: s.key,
        text: text.get(s.key) ?? '',
        status: s.status,
        content: s.content ?? null,
        page: s.page ?? null,
        quote: s.quote,
      })),
    }
  }

  /** 확정: 쓰는 장·반영 대기가 있으면 막고, 경고가 있으면 확인을 받는다 */
  async release(
    actor: Subject,
    id: string,
    input: { note?: string | null | undefined; acknowledgedWarnings?: boolean | undefined },
  ) {
    const { outline } = await this.writable(actor, id)
    const proposal = await this.store.get(id)
    const { views, ready, latest } = await this.current(id, outline)
    if (latest.some((s) => s.status === 'writing'))
      throw new DomainError('conflict', '쓰는 중인 장이 있습니다. 끝난 뒤 확정해 주세요')
    if (views.some((v) => v.pending))
      throw new DomainError('conflict', '반영 대기 항목이 있습니다. 반영한 뒤 확정해 주세요')
    const note = input.note?.trim() ?? ''
    if (note.length > FOLLOWUP_LIMITS.releaseNote)
      throw invalidField('note', `메모는 ${FOLLOWUP_LIMITS.releaseNote}자까지입니다`)
    const warnings = releaseWarnings({
      items: views,
      matrix: proposal?.matrix ?? [],
      findings: proposal?.findings ?? [],
      failedSections: latest.filter((s) => s.status === 'failed').length,
    })
    if (warningTotal(warnings) > 0 && !input.acknowledgedWarnings)
      throw new DomainError('conflict', '확인할 경고가 있습니다', { data: { warnings } })
    let release: ReleaseRecord
    try {
      release = await this.followups.createRelease({
        requestId: id,
        note,
        sectionIds: ready.map((s) => s.id),
        matrix: proposal?.matrix ?? [],
        findings: proposal?.findings ?? [],
        items: releaseItemsOf(views),
        warnings,
        finalizedBy: actor.userId,
      })
    } catch (error) {
      if (isUniqueViolation(error))
        throw new DomainError('conflict', '방금 다른 사람이 확정했습니다. 다시 시도해 주세요')
      throw error
    }
    await this.audit.record({
      action: 'proposal.finalized',
      targetType: 'ai_request',
      targetId: id,
      after: { number: release.number, warnings: warningTotal(warnings) },
    })
    return releaseSummary(release, await this.followups.names([release.finalizedBy]))
  }

  async releases(actor: Subject, id: string) {
    await this.access.proposal(actor, id)
    const list = await this.followups.releases(id)
    const names = await this.followups.names(list.map((r) => r.finalizedBy))
    return list.map((r) => releaseSummary(r, names))
  }

  /** 판 비교. to가 없으면 지금 초안 */
  async compare(actor: Subject, id: string, from: number, to: number | null) {
    await this.access.proposal(actor, id)
    const outline = (await this.store.get(id))?.outline
    if (!outline) throw new DomainError('conflict', '제안 골격이 없습니다')
    const side = async (number: number | null): Promise<ReleaseSide & { number: number | null }> => {
      if (number === null) {
        const { views, ready } = await this.current(id, outline)
        const proposal = await this.store.get(id)
        return { number, sections: ready, items: releaseItemsOf(views), matrix: proposal?.matrix ?? [] }
      }
      const release = await this.followups.release(id, number)
      if (!release) throw new DomainError('not-found', `확정판 v${number} 없음`)
      return {
        number,
        sections: await this.store.sectionsByIds(id, release.sectionIds),
        items: release.items,
        matrix: release.matrix,
      }
    }
    const [a, b] = await Promise.all([side(from), side(to)])
    return { from: a.number, to: b.number, ...compareReleases(a, b) }
  }
}
