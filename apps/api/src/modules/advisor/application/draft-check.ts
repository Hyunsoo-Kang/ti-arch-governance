import { isAdrGroundShape } from '@tig/rules'
import { Inject, Injectable } from '@nestjs/common'
import type { DivisionCode, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import {
  formatCitation,
  ArtifactReader,
  GetArtifactQuery,
  GetVersionQuery,
  parseCitation,
  parseItemCitation,
} from '../../artifacts/index.js'
import { BaselineConformance } from '../../baselines/index.js'
import { TechnologyService } from '../../taxonomy/index.js'
import type { FindingsSubmission } from '../domain/findings.js'
import type { ArtifactDigest } from './artifact-digest.js'
import { CitationVerifier } from './citation-verifier.js'
import { DraftScoring } from './draft-scoring.js'

export interface DraftTarget {
  code: string
  versionNo: number
  type: 'ADR' | 'REV'
  versionId: string
  divisionCodes: string[]
}

export interface DraftFact {
  technology: string
  citation: string
  level: string
  division: string
}

const MESSAGE_MAX = 800

/**
 * 리뷰·ADR 초안 점검(US4, research R10). 기준선 어긋남은 시스템이 계산해 지적으로 넣고 에이전트에는 사실로 준다.
 * AI 지적의 인용은 권고와 같은 규칙으로 검증하고, 추가할 근거는 확인된 인용만 남긴다.
 */
@Injectable()
export class DraftCheck {
  constructor(
    @Inject(GetArtifactQuery) private readonly artifacts: GetArtifactQuery,
    @Inject(GetVersionQuery) private readonly versions: GetVersionQuery,
    @Inject(BaselineConformance) private readonly baselines: BaselineConformance,
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
    @Inject(CitationVerifier) private readonly verifier: CitationVerifier,
    @Inject(Database) private readonly db: Database,
    @Inject(DraftScoring) private readonly scoring: DraftScoring,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
  ) {}

  /** 점검 대상 확인: REV·ADR 초안이고 요청자가 고칠 수 있어야 한다(FR-014) */
  async target(actor: Subject, citation: string): Promise<DraftTarget> {
    const parsed = parseCitation(citation)
    const type = parsed?.code.slice(0, 3)
    if (!parsed || (type !== 'ADR' && type !== 'REV'))
      throw new DomainError('validation', '리뷰·ADR 초안만 점검합니다', {
        errors: [{ field: 'target', message: '리뷰·ADR 초안 인용(CODE@vN)' }],
      })
    const detail = await this.artifacts.execute(actor, parsed.code)
    if (detail.readOnly) throw new DomainError('forbidden', '이 초안을 고칠 권한 없음')
    const version = await this.versions.execute(actor, parsed.code, parsed.versionNo)
    if (version.status !== 'draft')
      throw new DomainError('validation', '초안만 점검합니다', {
        errors: [{ field: 'target', message: '작성 중인 초안이 아닙니다' }],
      })
    const versionId = await this.reader.versionId(parsed.code, parsed.versionNo)
    if (!versionId) throw new DomainError('not-found', '버전 없음')
    return {
      code: parsed.code,
      versionNo: parsed.versionNo,
      type,
      versionId,
      divisionCodes: detail.divisions.map((d) => d.code),
    }
  }

  /** 에이전트에 줄 초안 본문과 시스템 사실(기준선 어긋남) */
  async material(actor: Subject, target: DraftTarget): Promise<{ draft: string; facts: DraftFact[] }> {
    const version = await this.versions.execute(actor, target.code, target.versionNo)
    const body = version.body as { technologyIds?: string[] }
    const ids = body.technologyIds ?? []
    const conflicts = await this.baselines.check({
      divisionCodes: target.divisionCodes as DivisionCode[],
      technologyIds: ids,
    })
    const names = await this.technologies.resolve(conflicts.map((c) => c.technologyId))
    const facts = conflicts.map((c) => ({
      technology: names.get(c.technologyId)?.name ?? c.technologyId,
      citation: c.citation,
      level: c.level,
      division: c.division,
    }))
    const draft = JSON.stringify({
      citation: formatCitation(target.code, target.versionNo),
      title: version.title,
      summary: version.summary,
      body: version.body,
    })
    return { draft: draft.slice(0, 40_000), facts }
  }

  /** 시스템 지적 + 검증한 AI 지적을 저장한다. ADR이면 기준표 점수(011 US3)도 함께 매긴다(실패해도 지적은 저장) */
  async save(
    requestId: string,
    targetType: 'ADR' | 'REV',
    facts: readonly DraftFact[],
    submission: FindingsSubmission,
    seen: ReadonlySet<string>,
    load: (base: string) => Promise<ArtifactDigest | null>,
  ): Promise<number> {
    const scored = targetType === 'ADR' ? this.scoring.score(requestId) : Promise.resolve(false)
    const rows: {
      category: 'baseline_conflict' | FindingsSubmission['findings'][number]['category']
      source: 'system' | 'ai'
      location: string
      message: string
      citations: unknown
      suggestedGround: string | null
    }[] = facts.map((f) => ({
      category: 'baseline_conflict',
      source: 'system',
      location: 'technologies',
      message: `${f.technology}: ${f.level === 'prohibited' ? '금지' : '기한 지난 퇴출 예정'} 기술입니다(${f.division} 기준선).`,
      citations: [{ ref: f.citation, verdict: 'verified' }],
      suggestedGround: null,
    }))
    for (const finding of submission.findings) {
      const citations = await Promise.all(
        finding.citations.map((ref) => this.verifier.judge(ref, { seen }, load)),
      )
      let suggested: string | null = null
      if (finding.suggestedGround) {
        const judged = await this.verifier.judge(finding.suggestedGround, { seen }, load)
        const parsed = parseItemCitation(finding.suggestedGround)
        // 근거로 넣을 수 있는 모양만: ADR 근거 규칙, 리뷰는 ADR도 근거로 받는다(004·005 규칙)
        const acceptable =
          parsed !== null &&
          (isAdrGroundShape(parsed.code, parsed.item?.kind === '#') ||
            (targetType === 'REV' && parsed.code.startsWith('ADR-')))
        if (judged.verdict === 'verified' && parsed && acceptable) suggested = finding.suggestedGround.trim()
      }
      rows.push({
        category: finding.category,
        source: 'ai',
        location: finding.location.slice(0, 40),
        message: finding.message.slice(0, MESSAGE_MAX),
        citations,
        suggestedGround: suggested,
      })
    }
    await this.db.client.aiDraftFinding.createMany({
      data: rows.map((r, i) => ({ requestId, seq: i + 1, ...r, citations: r.citations as object })),
    })
    await scored
    return rows.length
  }
}
