import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { isUniqueViolation } from '../../../shared/prisma/errors.js'
import { AuditRecorder } from '../../audit/index.js'
import { canStartAdr } from '../../decisions/index.js'
import {
  matrixCounts,
  matrixCsv,
  MAX_SECTION_REVISIONS,
  OVERVIEW_KEY,
  proposalMarkdown,
} from '../domain/proposal.js'
import { releaseAppendix, releaseHeader, type StoredItem } from '../domain/proposal-followup.js'
import { ProposalFollowupStore, type ReleaseRecord } from '../infrastructure/proposal-followup.store.js'
import { AiSettingsStore } from '../infrastructure/ai-settings.store.js'
import { ProposalStore, type SectionRecord } from '../infrastructure/proposal.store.js'
import { AgentRunner } from './agent-runner.js'
import {
  ADVISOR_MODEL,
  type AdvisorModel,
  assertAiAvailable,
  BACKGROUND_RUNNER,
  type BackgroundRunner,
} from './ports.js'
import { itemViews, releaseSummary } from './proposal-followup.views.js'
import { ProposalAdrService } from './proposal-adr.service.js'
import { RequestAccess } from './request-access.js'

export { MAX_SECTION_REVISIONS } from '../domain/proposal.js'

export interface ProposalExport {
  fileName: string
  contentType: string
  body: string
}

/** 054 제안 초안 조회·장 다시 쓰기·내보내기 */
@Injectable()
export class ProposalQueries {
  constructor(
    @Inject(ProposalStore) private readonly store: ProposalStore,
    @Inject(RequestAccess) private readonly access: RequestAccess,
    @Inject(AiSettingsStore) private readonly settings: AiSettingsStore,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(AgentRunner) private readonly runner: AgentRunner,
    @Inject(BACKGROUND_RUNNER) private readonly background: BackgroundRunner,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(ProposalFollowupStore) private readonly followups: ProposalFollowupStore,
    @Inject(ProposalAdrService) private readonly adrs: ProposalAdrService,
  ) {}

  /** 제안 보기. release가 있으면 그 확정판(읽기 전용) */
  async view(actor: Subject, id: string, releaseNumber?: number) {
    const request = await this.access.proposal(actor, id)
    const [proposal, documents, releases, adrs] = await Promise.all([
      this.store.get(id),
      this.store.documents(id),
      this.followups.releases(id),
      this.adrs.byDecision(id),
    ])
    if (!proposal) throw new DomainError('not-found', '제안 초안 없음')
    const release =
      releaseNumber === undefined ? null : (releases.find((r) => r.number === releaseNumber) ?? null)
    if (releaseNumber !== undefined && !release)
      throw new DomainError('not-found', `확정판 v${releaseNumber} 없음`)
    const { sections, shown, matrix, findings, items } = release
      ? await this.releaseContent(id, release)
      : await this.draftContent(id, proposal)
    const names = await this.followups.names(releases.map((r) => r.finalizedBy))
    const views = proposal.outline ? itemViews(proposal.outline, items, shown) : []
    return {
      requestId: request.id,
      status: request.status,
      projectId: request.projectId,
      projectKey: request.project ? `${request.project.division.code}/${request.project.code}` : null,
      projectName: request.project?.name ?? null,
      strategyNote: proposal.strategyNote,
      documents: documents.map((d) => ({
        id: d.documentId,
        title: d.title,
        kind: d.kind,
        revision: d.revision,
        sendMode: d.sendMode,
      })),
      outline: proposal.outline
        ? {
            summary: proposal.outline.summary,
            requirements: proposal.outline.requirements.map((r) => ({ ...r, response: r.response ?? null })),
            concerns: proposal.outline.concerns,
            decisions: proposal.outline.decisions.map((d) => ({
              ...d,
              citations: d.citations.map(citationView),
              adrs: adrs.get(d.key) ?? [],
            })),
            assumptions: proposal.outline.assumptions,
            questions: proposal.outline.questions,
          }
        : null,
      sections,
      matrix,
      matrixCounts: matrixCounts(matrix),
      findings: findings.map((f) => ({ ...f, exceptionAdr: f.exceptionAdr ?? null })),
      checkedAt: proposal.checkedAt?.toISOString() ?? null,
      items: views.map((v) => (release ? { ...v, pending: false } : v)),
      pendingCount: release ? 0 : views.filter((v) => v.pending).length,
      releases: releases.map((r) => releaseSummary(r, names)),
      release: release ? releaseSummary(release, names) : null,
      // 060: 확정판이 있고 ADR을 새로 만들 수 있는 사람
      canDraftAdr: releases.length > 0 && !!proposal.outline && canStartAdr(actor),
      canRewrite:
        !release &&
        request.status === 'completed' &&
        !!request.projectId &&
        (await this.access.canWriteProposal(actor, request.projectId)),
    }
  }

  private async draftContent(id: string, proposal: NonNullable<Awaited<ReturnType<ProposalStore['get']>>>) {
    const [latest, ready, items] = await Promise.all([
      this.store.latestSections(id),
      this.store.readySections(id),
      this.followups.items(id),
    ])
    const readyByKey = new Map(ready.map((s) => [s.key, s]))
    const sections = latest.map((s) => {
      // 다시 쓰기가 실패했으면 앞 판을 보여 준다
      const shown = s.status === 'failed' ? (readyByKey.get(s.key) ?? s) : s
      return sectionView(shown, s, shown !== s)
    })
    return { sections, shown: ready, matrix: proposal.matrix, findings: proposal.findings, items }
  }

  private async releaseContent(id: string, release: ReleaseRecord) {
    const shown = await this.store.sectionsByIds(id, release.sectionIds)
    const items: StoredItem[] = release.items.map((i) => ({
      ...i,
      appliedStatus: i.status,
      appliedContent: i.content,
      appliedAt: release.createdAt,
      updatedBy: release.finalizedBy,
      updatedAt: release.createdAt,
    }))
    return {
      sections: shown.map((s) => sectionView(s, s, false)),
      shown,
      matrix: release.matrix,
      findings: release.findings,
      items,
    }
  }

  /** 장 다시 쓰기(명세 6): 새 판을 열고 백그라운드로 쓴다. 요청 한도에는 세지 않는다 */
  async rewrite(actor: Subject, id: string, key: string, instruction: string | undefined) {
    const request = await this.access.proposal(actor, id)
    if (request.status !== 'completed')
      throw new DomainError('conflict', '제안 초안이 아직 끝나지 않았습니다')
    if (!request.projectId || !(await this.access.canWriteProposal(actor, request.projectId)))
      throw new DomainError('forbidden', '이 제안 초안을 고칠 권한 없음')
    assertAiAvailable(await this.settings.read(), this.model)
    const proposal = await this.store.get(id)
    const keys = new Set([OVERVIEW_KEY, ...(proposal?.outline?.concerns.map((c) => c.key) ?? [])])
    if (!keys.has(key)) throw new DomainError('not-found', '장 없음')
    const latest = (await this.store.latestSections(id)).find((s) => s.key === key)
    if (latest?.status === 'writing') throw new DomainError('conflict', '이 장을 이미 쓰고 있습니다')
    if ((latest?.revision ?? 0) >= MAX_SECTION_REVISIONS)
      throw invalidField('key', `한 장은 ${MAX_SECTION_REVISIONS}번까지 다시 쓸 수 있습니다`)
    const note = instruction?.trim() || null
    let opened: { id: string; revision: number }
    try {
      opened = await this.store.openSection({
        requestId: id,
        key,
        position: latest?.position ?? 0,
        title: latest?.title ?? key,
        createdBy: actor.userId,
        instruction: note,
      })
    } catch (error) {
      if (isUniqueViolation(error)) throw new DomainError('conflict', '이 장을 이미 쓰고 있습니다')
      throw error
    }
    await this.audit.record({
      action: 'proposal.section_rewritten',
      targetType: 'ai_request',
      targetId: id,
      after: { key, revision: opened.revision, instruction: note },
    })
    this.background.run(`proposal ${id} ${key}`, () =>
      this.runner.rewriteSection(id, actor.userId, { id: opened.id, key, instruction: note }),
    )
    return { key, revision: opened.revision }
  }

  async export(
    actor: Subject,
    id: string,
    format: 'md' | 'csv',
    section?: string,
    releaseNumber?: number,
  ): Promise<ProposalExport> {
    const request = await this.access.proposal(actor, id)
    const proposal = await this.store.get(id)
    if (!proposal?.outline) throw new DomainError('conflict', '아직 내보낼 내용이 없습니다')
    const release = releaseNumber === undefined ? null : await this.followups.release(id, releaseNumber)
    if (releaseNumber !== undefined && !release)
      throw new DomainError('not-found', `확정판 v${releaseNumber} 없음`)
    const sections = release
      ? await this.store.sectionsByIds(id, release.sectionIds)
      : await this.store.readySections(id)
    const matrix = release?.matrix ?? proposal.matrix
    const name = request.project?.name ?? '제안'
    const base = `${request.project?.code ?? 'proposal'}-${id.slice(0, 8)}${release ? `-v${release.number}` : ''}`
    let result: ProposalExport
    if (format === 'csv') {
      const titles = new Map(sections.map((s) => [s.key, s.title]))
      result = {
        fileName: `${base}-requirements.csv`,
        contentType: 'text/csv; charset=utf-8',
        body: matrixCsv(matrix, (key) => titles.get(key) ?? key),
      }
    } else {
      const chosen = section ? sections.filter((s) => s.key === section) : sections
      if (section && chosen.length === 0) throw new DomainError('not-found', '장 없음')
      const references = new Set(
        sections.flatMap((s) => s.citations.filter((c) => c.reference).map((c) => c.ref)),
      )
      result = {
        fileName: `${base}${section ? `-${section}` : ''}.md`,
        contentType: 'text/markdown; charset=utf-8',
        body: await this.markdown(
          `${name} 기술 아키텍처 제안`,
          chosen,
          references,
          release,
          !section,
          proposal.outline,
        ),
      }
    }
    await this.audit.record({
      action: 'proposal.exported',
      targetType: 'ai_request',
      targetId: id,
      after: { format, section: section ?? null, release: release?.number ?? null },
    })
    return result
  }

  /** 확정판 전체 내보내기는 머리(판·확정일·메모)와 가정·확인 사항 부록을 붙인다 */
  private async markdown(
    title: string,
    sections: readonly SectionRecord[],
    references: ReadonlySet<string>,
    release: ReleaseRecord | null,
    whole: boolean,
    outline: NonNullable<Awaited<ReturnType<ProposalStore['get']>>>['outline'],
  ): Promise<string> {
    const body = proposalMarkdown(title, sections, (ref) => references.has(ref))
    if (!release || !whole || !outline) return body
    const docIds = release.items.flatMap((i) => (i.documentId ? [i.documentId] : []))
    const titles = await this.followups.documentTitles(docIds)
    const [head, ...rest] = body.split('\n\n')
    return `${[head, releaseHeader(release), ...rest].join('\n\n').trimEnd()}\n\n${releaseAppendix(outline, release.items, (docId) => titles.get(docId) ?? null)}\n`
  }
}

const citationView = (c: { ref: string; verdict: string; title?: string; reference?: boolean }) => ({
  ref: c.ref,
  verdict: c.verdict,
  title: c.title ?? null,
  reference: c.reference ?? false,
})

function sectionView(shown: SectionRecord, latest: SectionRecord, fallback: boolean) {
  return {
    key: shown.key,
    position: shown.position,
    revision: shown.revision,
    title: shown.title,
    body: shown.body,
    status: fallback ? 'ready' : shown.status,
    failure: fallback ? latest.failure : shown.failure,
    instruction: shown.instruction,
    requirementIds: shown.requirementIds,
    technologies: shown.technologies,
    citations: shown.citations.map(citationView),
    fallback,
    createdAt: shown.createdAt.toISOString(),
  }
}
