import { GROUNDS_MAX, TITLE_MAX, isAdrGroundShape } from '@tig/rules'
import { Inject, Injectable } from '@nestjs/common'
import {
  areasOf,
  DIVISION_CODES,
  type ArchitectArea,
  type DivisionCode,
  type Subject,
} from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { scopeFrom } from '../../../shared/scope/document-scope.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactReader, GetArtifactQuery, parseCitation, parseItemCitation } from '../../artifacts/index.js'
import { AdrDrafts, canStartAdr } from '../../decisions/index.js'
import { allClaims, type StoredAdvice, type StoredClaim } from '../domain/advice.js'
import { displayId } from '../domain/request.js'
import { AdviceStore } from '../infrastructure/advice.store.js'
import type { RequestRecord } from '../domain/request-record.js'
import { RequestAccess } from './request-access.js'

export interface AdrDraftPreview {
  title: string
  area: ArchitectArea
  divisionCodes: DivisionCode[]
  projectCode: string | null
  systemIds: string[]
  context: string
  options: { name: string; pros: string[]; cons: string[] }[]
  decision: string
  grounds: string[]
  claimKeys: string[]
}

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
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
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
    // 047: 제안 방향은 장단점이 있어 그대로 대안이 된다. 빈칸만 골랐으면 아직 정한 것이 없어 결정은 비운다
    const directions = picked.filter((c) => c.pros || c.cons)
    const gapsOnly = picked.every((c) => advice.sections.gaps.includes(c))
    const options =
      directions.length > 0
        ? directions.map((c) => ({ name: c.statement.slice(0, 50), pros: c.pros ?? [], cons: c.cons ?? [] }))
        : techs.length > 0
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
          return parsed !== null && isAdrGroundShape(parsed.code, parsed.item?.kind === '#')
        }),
      ),
    ].slice(0, GROUNDS_MAX)
    const division = DIVISION_CODES.find((c) => c !== 'COMMON' && c === request.division?.code)
    const area = areasOf(actor)[0] ?? request.areas[0] ?? 'TA'
    return {
      title: (recommended?.statement ?? advice.summary).slice(0, TITLE_MAX),
      area,
      divisionCodes: division ? [division] : [],
      projectCode: request.project ? `${request.project.division.code}/${request.project.code}` : null,
      systemIds: [
        ...new Set([...(request.systemId ? [request.systemId] : []), ...request.systems.map((s) => s.id)]),
      ],
      context: [
        advice.summary,
        ...picked.map((c) => `- ${c.statement}: ${c.rationale}`),
        `(AI 권고 ${displayId(request.id)}에서 시작)`,
      ]
        .join('\n')
        .slice(0, 4000),
      options,
      decision: gapsOnly ? '' : (recommended?.statement ?? ''),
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
        scope: scopeFrom(input.divisionCodes),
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
    // 산출물 테이블은 산출물 모듈이 읽는다(모듈 경계)
    if (!(await this.reader.citesGround(target, ground)))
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
    const versionId = await this.reader.versionId(code, versionNo)
    if (!versionId) return []
    const rows = await this.db.client.aiApplication.findMany({
      where: { targetVersionId: versionId },
      orderBy: { createdAt: 'asc' },
      select: {
        requestId: true,
        action: true,
        citation: true,
        claimKeys: true,
        createdAt: true,
        request: { select: { kind: true } },
      },
    })
    return rows.map((r) => ({
      requestId: r.requestId,
      displayId: displayId(r.requestId),
      requestKind: r.request.kind,
      action: r.action,
      citation: r.citation,
      claimKeys: r.claimKeys,
      createdAt: r.createdAt.toISOString(),
    }))
  }

  private async own(actor: Subject, id: string): Promise<{ request: RequestRecord; advice: StoredAdvice }> {
    const request = await this.access.owned(actor, id)
    if (request.kind !== 'advice' || request.status !== 'completed' || !request.advice)
      throw new DomainError('validation', '완료된 권고만 옮길 수 있습니다')
    return { request, advice: request.advice.body }
  }

  private async verifiedCitations(request: RequestRecord): Promise<Set<string>> {
    if (request.kind === 'advice' && request.advice)
      return new Set(allClaims(request.advice.body).flatMap(shown))
    const findings = await this.results.findings(request.id)
    return new Set(findings.flatMap((f) => (f.suggestedGround ? [f.suggestedGround] : [])))
  }

  /** 출처(FR-019)와 감사를 남긴다. 060 제안 초안 결정도 같은 기록을 쓴다 */
  async record(
    actor: Subject,
    request: RequestRecord,
    action: 'adr_draft_created' | 'ground_added',
    target: string,
    claimKeys: readonly string[],
    citation: string | null,
    extra: Record<string, unknown> = {},
  ): Promise<void> {
    const parsed = parseCitation(target)
    const versionId = parsed ? await this.reader.versionId(parsed.code, parsed.versionNo) : null
    if (!versionId) throw new DomainError('not-found', '대상 버전 없음')
    await this.db.client.aiApplication.create({
      data: {
        requestId: request.id,
        action,
        targetVersionId: versionId,
        claimKeys: [...claimKeys],
        citation,
        actorId: actor.userId,
      },
    })
    await this.audit.record({
      action: 'advisor.applied',
      targetType: 'ai_request',
      targetId: request.id,
      after: { action, target, citation, claimKeys, ...extra },
    })
  }
}
