import { TITLE_MAX } from '@tig/rules'
import { Inject, Injectable } from '@nestjs/common'
import { areasOf, type ArchitectArea, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { GetArtifactQuery, parseCitation, parseItemCitation } from '../../artifacts/index.js'
import { AdrDrafts, canStartAdr } from '../../decisions/index.js'
import { allClaims, type StoredAdvice, type StoredClaim } from '../domain/advice.js'
import { displayId } from '../domain/request.js'
import { AdviceStore } from '../infrastructure/advice.store.js'
import type { RequestRow } from '../infrastructure/request.store.js'
import { RequestAccess } from './request-access.js'

export interface AdrDraftPreview {
  title: string
  area: ArchitectArea
  divisionCodes: string[]
  projectCode: string | null
  systemIds: string[]
  context: string
  options: { name: string; pros: string[]; cons: string[] }[]
  decision: string
  grounds: string[]
  claimKeys: string[]
}

const GROUND_TYPES = new Set(['PRN', 'BSL'])

const shown = (c: StoredClaim) => c.citations.filter((x) => x.verdict === 'verified').map((x) => x.ref)

/** 권고 → 공식 기록(US5, FR-017~FR-019). AI가 직접 만들지 않고 사람이 확인한 미리보기로만 만든다 */
@Injectable()
export class ApplicationsService {
  constructor(
    @Inject(RequestAccess) private readonly access: RequestAccess,
    @Inject(AdviceStore) private readonly results: AdviceStore,
    @Inject(AdrDrafts) private readonly adrs: AdrDrafts,
    @Inject(GetArtifactQuery) private readonly artifacts: GetArtifactQuery,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  /** 결정적 미리보기: 고른 주장으로 제목·배경·대안·결정 후보·근거를 채운다. 아무것도 만들지 않는다 */
  async preview(actor: Subject, id: string, claimKeys: readonly string[]): Promise<AdrDraftPreview> {
    const { request, advice } = await this.own(actor, id)
    if (!canStartAdr(actor)) throw new DomainError('forbidden', 'ADR 작성 권한 없음')
    const picked = allClaims(advice).filter((c) => claimKeys.includes(c.key))
    if (picked.length === 0)
      throw new DomainError('validation', '옮길 권고를 골라 주세요', {
        errors: [{ field: 'claims', message: '권고 항목을 하나 이상 고르세요' }],
      })
    const techs = picked.filter((c) => c.technology)
    const options =
      techs.length > 0
        ? techs.map((c) => ({
            name: c.technology?.name ?? c.statement.slice(0, 50),
            pros: c.stance === 'recommend' ? [c.statement] : [],
            cons: c.stance === 'avoid' ? [c.statement] : [],
          }))
        : picked.slice(0, 5).map((c) => ({ name: c.statement.slice(0, 50), pros: [], cons: [] }))
    const recommended = techs.find((c) => c.stance === 'recommend' && !c.conflict) ?? picked[0]
    const grounds = [
      ...new Set(
        picked.flatMap(shown).filter((ref) => {
          const parsed = parseItemCitation(ref)
          const type = parsed?.code.slice(0, 3) ?? ''
          // ADR 근거: 원칙, 또는 기준선 항목(#n)만(004 규칙)
          return GROUND_TYPES.has(type) && (type === 'PRN' || parsed?.item?.kind === '#')
        }),
      ),
    ].slice(0, 30)
    const division = request.division?.code
    const area = areasOf(actor)[0] ?? request.areas[0] ?? 'TA'
    return {
      title: (recommended?.statement ?? advice.summary).slice(0, TITLE_MAX),
      area,
      divisionCodes: division && division !== 'COMMON' ? [division] : [],
      projectCode: request.project ? `${request.project.division.code}/${request.project.code}` : null,
      systemIds: request.systemId ? [request.systemId] : [],
      context: [
        advice.summary,
        ...picked.map((c) => `- ${c.statement}: ${c.rationale}`),
        `(AI 권고 ${displayId(request.id)}에서 시작)`,
      ]
        .join('\n')
        .slice(0, 4000),
      options,
      decision: recommended?.statement ?? '',
      grounds,
      claimKeys: picked.map((c) => c.key),
    }
  }

  /** 확인한 미리보기로 ADR 초안을 만든다(004 규칙·권한). 근거는 이 권고에서 확인된 인용만 */
  async createAdr(
    actor: Subject,
    id: string,
    input: AdrDraftPreview,
  ): Promise<{ code: string; versionNo: number }> {
    const { request, advice } = await this.own(actor, id)
    const verified = new Set(allClaims(advice).flatMap(shown))
    const grounds = input.grounds.filter((g) => verified.has(g))
    const decisionNote = input.decision.trim()
      ? `\n\n결정 후보(AI 제안, 사람이 고른다): ${input.decision.trim()}`
      : ''
    // ADR 생성·초안 저장·출처(FR-019)를 한 트랜잭션에: 출처 기록만 실패해 ADR이 남으면 다시 눌렀을 때 초안이 하나 더 생긴다
    return this.db.transaction(async () => {
      const created = await this.adrs.createFromProposal(actor, {
        area: input.area,
        title: input.title,
        scope:
          input.divisionCodes.length > 0
            ? { kind: 'divisions', codes: input.divisionCodes as ('FIN' | 'AIR' | 'LOG' | 'MOB')[] }
            : { kind: 'common' },
        ...(input.projectCode ? { projectCode: input.projectCode } : {}),
        context: `${input.context}${decisionNote}`.slice(0, 5000),
        options: input.options.slice(0, 10),
        systemIds: input.systemIds,
        grounds,
      })
      await this.record(
        actor,
        request,
        'adr_draft_created',
        `${created.code}@v${created.versionNo}`,
        input.claimKeys,
        null,
      )
      return created
    })
  }

  /** 근거 추가 출처(FR-018): 화면이 초안 저장(If-Match) 뒤 부른다. 초안에 실제로 그 근거가 있어야 한다 */
  async recordGround(
    actor: Subject,
    id: string,
    input: {
      target: string
      citation: string
      claimKeys?: string[] | undefined
      findingSeq?: number | undefined
    },
  ): Promise<void> {
    const request = await this.access.owned(actor, id)
    const allowed = await this.verifiedCitations(request)
    if (!allowed.has(input.citation.trim()))
      throw new DomainError('validation', '권고에서 확인된 인용이 아닙니다', {
        errors: [{ field: 'citation', message: '확인된 인용만 넣을 수 있습니다' }],
      })
    const target = parseCitation(input.target)
    const ground = parseItemCitation(input.citation)
    if (!target || !ground) throw new DomainError('validation', '인용 형식 오류')
    await this.artifacts.execute(actor, target.code)
    const present = await this.db.client.artifactReference.count({
      where: {
        relation: 'grounds',
        toVersionNo: ground.versionNo,
        to: { code: ground.code },
        from: { versionNo: target.versionNo, artifact: { code: target.code } },
      },
    })
    if (present === 0)
      throw new DomainError('validation', '초안에 그 근거가 없습니다', {
        errors: [{ field: 'target', message: '초안을 먼저 저장해 주세요' }],
      })
    await this.record(
      actor,
      request,
      'ground_added',
      input.target,
      input.claimKeys ?? [],
      input.citation.trim(),
    )
    if (input.findingSeq !== undefined)
      await this.results.resolveFinding(id, input.findingSeq, 'applied', actor.userId)
  }

  /** 산출물 버전에 남은 AI 출처(FR-019, US5-4) — 그 산출물을 볼 수 있는 사람 */
  async provenance(actor: Subject, code: string, versionNo: number) {
    await this.artifacts.execute(actor, code)
    const rows = await this.db.client.aiApplication.findMany({
      where: { targetVersion: { versionNo, artifact: { code } } },
      orderBy: { createdAt: 'asc' },
      select: { requestId: true, action: true, citation: true, claimKeys: true, createdAt: true },
    })
    return rows.map((r) => ({
      requestId: r.requestId,
      displayId: displayId(r.requestId),
      action: r.action,
      citation: r.citation,
      claimKeys: r.claimKeys,
      createdAt: r.createdAt.toISOString(),
    }))
  }

  private async own(actor: Subject, id: string): Promise<{ request: RequestRow; advice: StoredAdvice }> {
    const request = await this.access.owned(actor, id)
    if (request.kind !== 'advice' || request.status !== 'completed' || !request.advice)
      throw new DomainError('validation', '완료된 권고만 옮길 수 있습니다')
    return { request, advice: request.advice.body as unknown as StoredAdvice }
  }

  private async verifiedCitations(request: RequestRow): Promise<Set<string>> {
    if (request.kind === 'advice' && request.advice)
      return new Set(allClaims(request.advice.body as unknown as StoredAdvice).flatMap(shown))
    const findings = await this.results.findings(request.id)
    return new Set(findings.flatMap((f) => (f.suggestedGround ? [f.suggestedGround] : [])))
  }

  private async record(
    actor: Subject,
    request: RequestRow,
    action: 'adr_draft_created' | 'ground_added',
    target: string,
    claimKeys: readonly string[],
    citation: string | null,
  ): Promise<void> {
    const parsed = parseCitation(target)
    const version = parsed
      ? await this.db.client.artifactVersion.findFirst({
          where: { versionNo: parsed.versionNo, artifact: { code: parsed.code } },
          select: { id: true },
        })
      : null
    if (!version) throw new DomainError('not-found', '대상 버전 없음')
    await this.db.client.aiApplication.create({
      data: {
        requestId: request.id,
        action,
        targetVersionId: version.id,
        claimKeys: [...claimKeys],
        citation,
        actorId: actor.userId,
      },
    })
    await this.audit.record({
      action: 'advisor.applied',
      targetType: 'ai_request',
      targetId: request.id,
      after: { action, target, citation, claimKeys },
    })
  }
}
