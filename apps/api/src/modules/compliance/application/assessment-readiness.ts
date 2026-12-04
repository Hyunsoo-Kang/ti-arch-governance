import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, DivisionCode, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { kstToday } from '../../../shared/time/date.js'
import { ArtifactReader, formatCitation } from '../../artifacts/index.js'
import { rulesOf } from '../domain/answers.js'
import { checkBody, type CmpBody, isBaselineKey, keyNo } from '../domain/cmp-body.js'
import { assessmentReadiness, type ReadinessItem } from '../domain/readiness.js'
import type { GroundRef } from '../domain/templates.js'
import { AssessmentRepository } from '../infrastructure/prisma-assessment.repository.js'
import { TemplateRepository, type TemplateVersionRow } from '../infrastructure/prisma-template.repository.js'
import { AssessmentLoader } from './assessment-loader.js'
import { scoreOfBody } from '../domain/score.js'
import { parseGroundCitation } from '../domain/templates.js'
import { orNullIfMissing } from '../../../shared/errors/missing.js'

type VersionLike = { id: string; title: string; body: unknown; versionNo: number }

export interface Requirement {
  key: string
  label: string
  area: ArchitectArea
  divisions: DivisionCode[]
}

/**
 * 결재 요청 사전 검사(FR-027)와 예외 근거 결재자 요건(FR-024). 결재 요청·화면 미리보기·승인 직전이 같은 계산을 쓴다.
 */
@Injectable()
export class AssessmentReadiness {
  constructor(
    @Inject(AssessmentRepository) private readonly store: AssessmentRepository,
    @Inject(TemplateRepository) private readonly templates: TemplateRepository,
    @Inject(AssessmentLoader) private readonly loader: AssessmentLoader,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(Database) private readonly db: Database,
  ) {}

  /** 화면용(GET …/readiness): 최신 버전 기준 */
  async preview(actor: Subject, code: string) {
    const { artifact, versions } = await this.loader.loadLatest(actor, code)
    const version = versions.find((v) => v.versionNo === artifact.snapshot.latestVersionNo) ?? versions.at(-1)
    if (!version) throw new DomainError('not-found', '버전 없음')
    return this.of(artifact.snapshot.id, version)
  }

  async of(artifactId: string, version: VersionLike) {
    const { body, templateVersion, row, meta } = await this.context(artifactId, version)
    const actions = await this.db.client.complianceAction.findMany({
      where: { assessmentId: artifactId },
      select: { itemKeys: true },
    })
    const { problems, warnings } = assessmentReadiness({
      body,
      selfPending: row.selfCheckerId !== null && meta.selfSubmittedAt === null,
      actionItemKeys: new Set(actions.flatMap((a) => a.itemKeys)),
      retiredGrounds: await this.retired(version.id),
      today: kstToday(),
    })
    const rule = rulesOf(templateVersion.items)
    return {
      problems,
      warnings,
      score: {
        ...scoreOfBody(body, rule, templateVersion.passThreshold),
        passThreshold: templateVersion.passThreshold,
      },
      requirements: await this.requirements(body, templateVersion),
    }
  }

  /** 막는 문제가 있으면 not-ready(대체·폐기된 근거·증빙만이면 grounds-retired) */
  async require(artifactId: string, version: VersionLike): Promise<void> {
    const { problems } = await this.of(artifactId, version)
    if (problems.length === 0) return
    const retired = problems.find((p: ReadinessItem) => p.code === 'grounds-retired')
    if (retired && problems.length === 1)
      throw new DomainError('grounds-retired', retired.message, {
        data: { citations: await this.retired(version.id) },
      })
    throw new DomainError('not-ready', problems[0]?.message ?? '결재를 요청할 수 없음', {
      data: { problems },
    })
  }

  /** 근거·증빙 커널 참조 중 대체·폐기된 대상(`CODE@vN`) */
  async retired(versionId: string): Promise<string[]> {
    const refs = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: versionId, relation: { in: ['grounds', 'evidence'] } },
      select: { toVersionNo: true, to: { select: { code: true, lifecycle: true } } },
    })
    const result: string[] = []
    for (const r of refs) {
      const target = await orNullIfMissing(this.reader.unchecked(r.to.code))
      const pinned = target?.versions.find((v) => v.versionNo === r.toVersionNo)
      if (
        !target ||
        target.artifact.snapshot.lifecycle !== 'active' ||
        pinned?.status === 'superseded' ||
        pinned?.status === 'deprecated'
      )
        result.push(formatCitation(r.to.code, r.toVersionNo))
    }
    return result
  }

  /**
   * 예외 결재자 요건(FR-024): 자체 예외(사유·만료일) 항목의 근거 원칙·기준선마다 그 영역 × 적용 범위 아키텍트가
   * 결재자 중 한 명 이상(004 FR-008a와 같은 메커니즘).
   */
  async requirements(body: CmpBody, templateVersion: TemplateVersionRow): Promise<Requirement[]> {
    const byNo = new Map(templateVersion.items.map((i) => [i.no, i]))
    const baselineOf = new Map(body.baselineItems.map((b) => [`B-${b.no}`, b]))
    const grounds: GroundRef[] = []
    for (const item of body.items) {
      if (item.judgment.value !== 'exception' || item.exception?.kind !== 'own') continue
      if (isBaselineKey(item.key)) {
        const b = baselineOf.get(item.key)
        const g = b ? parseGroundCitation(b.citation) : null
        if (g) grounds.push(g)
      } else grounds.push(...(byNo.get(keyNo(item.key))?.grounds ?? []))
    }
    const result = new Map<string, Requirement>()
    for (const g of grounds) {
      if (result.has(g.code)) continue
      const target = await orNullIfMissing(this.reader.unchecked(g.code))
      const area = target?.artifact.snapshot.architectArea
      if (!target || !area) continue
      const divisions = target.artifact.snapshot.divisionCodes
      result.set(g.code, {
        key: g.code,
        label: `${g.code} — ${area} ${divisions.join('·')} 아키텍트`,
        area,
        divisions,
      })
    }
    return [...result.values()]
  }

  async context(artifactId: string, version: VersionLike) {
    const row = await this.store.get(artifactId)
    const meta = await this.store.version(version.id)
    if (!row || !meta) throw new DomainError('not-found', '평가 없음')
    const templateVersion = await this.templates.version(meta.templateVersionId)
    if (!templateVersion) throw new DomainError('not-found', '평가표 버전 없음')
    const body = checkBody(
      version.body,
      templateVersion.items.map((i) => i.no),
    )
    return { row, meta, templateVersion, body }
  }
}
