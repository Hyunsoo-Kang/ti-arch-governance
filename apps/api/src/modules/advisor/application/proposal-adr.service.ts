import { GROUNDS_MAX, TITLE_MAX, isAdrGroundShape } from '@tig/rules'
import { Inject, Injectable } from '@nestjs/common'
import { areasOf, DIVISION_CODES, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { scopeFrom } from '../../../shared/scope/document-scope.js'
import { ArtifactReader, parseItemCitation } from '../../artifacts/index.js'
import { AdrDrafts, canStartAdr } from '../../decisions/index.js'
import { readableTokens, type StoredDecision } from '../domain/proposal.js'
import { displayId } from '../domain/request.js'
import type { RequestRecord } from '../domain/request-record.js'
import { ProposalFollowupStore } from '../infrastructure/proposal-followup.store.js'
import { ProposalStore } from '../infrastructure/proposal.store.js'
import { type AdrDraftPreview, ApplicationsService } from './applications.service.js'
import { RequestAccess } from './request-access.js'

export interface ProposalAdrRef {
  code: string
  versionNo: number
}

export interface ProposalAdrPreview extends AdrDraftPreview {
  release: number
  existing: ProposalAdrRef[]
}

const verified = (d: StoredDecision) => d.citations.filter((c) => c.verdict === 'verified').map((c) => c.ref)

/** ADR 근거 형식(원칙, 기준선 항목)에 맞는 인용인가 */
const isGround = (ref: string): boolean => {
  const parsed = parseItemCitation(ref)
  return parsed !== null && isAdrGroundShape(parsed.code, parsed.item?.kind === '#')
}

/**
 * 060 확정판 핵심 결정(D-n) → ADR 초안. 권고 → ADR 초안(US5)과 같은 규칙:
 * 결정적 미리보기를 사람이 고쳐 확인해야 만들고, 결정 칸은 비운다
 */
@Injectable()
export class ProposalAdrService {
  constructor(
    @Inject(RequestAccess) private readonly access: RequestAccess,
    @Inject(ProposalStore) private readonly store: ProposalStore,
    @Inject(ProposalFollowupStore) private readonly followups: ProposalFollowupStore,
    @Inject(AdrDrafts) private readonly adrs: AdrDrafts,
    @Inject(ApplicationsService) private readonly applications: ApplicationsService,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(Database) private readonly db: Database,
  ) {}

  async preview(actor: Subject, id: string, key: string, release?: number): Promise<ProposalAdrPreview> {
    const { request, decision, summary, number } = await this.source(actor, id, key, release)
    const refs = verified(decision)
    const related = refs.filter((r) => !isGround(r))
    const division = DIVISION_CODES.find((c) => c !== 'COMMON' && c === request.division?.code)
    const existing = (await this.byDecision(id)).get(decision.key) ?? []
    return {
      // 결정 문장은 대안·결정 후보로 간다. 제목은 무엇을 정하는지만
      title: decision.title.slice(0, TITLE_MAX),
      area: areasOf(actor)[0] ?? request.areas[0] ?? 'TA',
      divisionCodes: division ? [division] : [],
      projectCode: request.project ? `${request.project.division.code}/${request.project.code}` : null,
      systemIds: [
        ...new Set([...(request.systemId ? [request.systemId] : []), ...request.systems.map((s) => s.id)]),
      ],
      // 골격의 인용 토큰(⟦ADR-0002@v1⟧, ⟦RFP p.10⟧)은 ADR 글에서 읽는 꼴로
      context: [
        readableTokens(summary),
        `- ${decision.title}: ${readableTokens(decision.rationale)}`,
        ...(related.length > 0 ? [`관련 기록: ${related.join(', ')}`] : []),
        `(AI 제안 초안 ${displayId(request.id)} 확정판 v${number}의 ${decision.key}에서 시작)`,
      ]
        .join('\n')
        .slice(0, 4000),
      options: [decision.decision, ...decision.alternatives].slice(0, 10).map((name) => ({
        name: name.slice(0, 120),
        pros: [],
        cons: [],
      })),
      decision: decision.decision.slice(0, 400),
      grounds: refs.filter(isGround).slice(0, GROUNDS_MAX),
      claimKeys: [decision.key],
      release: number,
      existing,
    }
  }

  async create(
    actor: Subject,
    id: string,
    key: string,
    input: AdrDraftPreview & { release: number },
  ): Promise<ProposalAdrRef> {
    const { request, decision, number } = await this.source(actor, id, key, input.release)
    const allowed = new Set(verified(decision).filter(isGround))
    const grounds = input.grounds.filter((g) => allowed.has(g))
    const decisionNote = input.decision.trim()
      ? `\n\n결정 후보(제안에서 약속, 사람이 정한다): ${input.decision.trim()}`
      : ''
    return this.db.transaction(async () => {
      const created = await this.adrs.createFromProposal(actor, {
        area: input.area,
        title: input.title,
        scope: scopeFrom(input.divisionCodes),
        ...(input.projectCode ? { projectCode: input.projectCode } : {}),
        context: `${input.context}${decisionNote}`.slice(0, 5000),
        options: input.options.slice(0, 10),
        systemIds: input.systemIds,
        grounds,
      })
      await this.applications.record(
        actor,
        request,
        'adr_draft_created',
        `${created.code}@v${created.versionNo}`,
        [decision.key],
        null,
        { release: number },
      )
      return created
    })
  }

  /** 결정 키마다 만든 ADR 초안(출처 기록). 제안 보기가 쓴다 */
  async byDecision(requestId: string): Promise<Map<string, ProposalAdrRef[]>> {
    const rows = await this.db.client.aiApplication.findMany({
      where: { requestId, action: 'adr_draft_created' },
      orderBy: { createdAt: 'asc' },
      select: { targetVersionId: true, claimKeys: true },
    })
    const out = new Map<string, ProposalAdrRef[]>()
    for (const row of rows) {
      const ref = await this.reader.locate(row.targetVersionId)
      if (!ref) continue
      for (const k of row.claimKeys) out.set(k, [...(out.get(k) ?? []), ref])
    }
    return out
  }

  private async source(
    actor: Subject,
    id: string,
    key: string,
    release: number | undefined,
  ): Promise<{ request: RequestRecord; decision: StoredDecision; summary: string; number: number }> {
    const request = await this.access.proposal(actor, id)
    if (!canStartAdr(actor)) throw new DomainError('forbidden', 'ADR 작성 권한 없음')
    const [proposal, releases] = await Promise.all([this.store.get(id), this.followups.releases(id)])
    const decision = proposal?.outline?.decisions.find((d) => d.key === key)
    if (!proposal?.outline || !decision) throw new DomainError('not-found', `결정 ${key} 없음`)
    if (releases.length === 0)
      throw new DomainError('validation', '확정판이 있어야 ADR 초안으로 옮길 수 있습니다')
    // releases는 최근 판부터
    const picked = release === undefined ? releases[0] : releases.find((r) => r.number === release)
    if (!picked) throw new DomainError('not-found', `확정판 v${release} 없음`)
    return { request, decision, summary: proposal.outline.summary, number: picked.number }
  }
}
