import { randomUUID } from 'node:crypto'
import { Inject, Injectable } from '@nestjs/common'
import { hasRole, readScope, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactReader, formatCitation, userRef } from '../../artifacts/index.js'
import { rulesOf } from '../domain/answers.js'
import { checkBody, type CmpBody, isBaselineKey, keyNo } from '../domain/cmp-body.js'
import { kstToday } from '../domain/exception.js'
import { AssessmentRepository } from '../infrastructure/prisma-assessment.repository.js'
import { TemplateRepository } from '../infrastructure/prisma-template.repository.js'
import { type AssessmentSource, AssessmentViews, scoreOfBody } from './assessment-views.js'
import { stageOf } from './stage.js'

export interface ListFilter {
  campaignId?: string | undefined
  division?: string | undefined
  systemId?: string | undefined
  stage?: string | undefined
  grade?: string | undefined
  needsReview?: boolean | undefined
  openActions?: boolean | undefined
  overdue?: boolean | undefined
  overdueActions?: boolean | undefined
  groundCode?: string | undefined
  groundItemNo?: number | undefined
  q?: string | undefined
  from?: string | undefined
  to?: string | undefined
}

const APPROVING = ['approved', 'waived'] as const

/**
 * 평가 목록·비교·반출(US7, FR-040·FR-042·FR-050, research C15·C20·C21). 볼 수 있는 평가만 다루고, 영업은 진행 모양만 받는다.
 */
@Injectable()
export class AssessmentQueries {
  constructor(
    @Inject(AssessmentViews) private readonly views: AssessmentViews,
    @Inject(AssessmentRepository) private readonly store: AssessmentRepository,
    @Inject(TemplateRepository) private readonly templates: TemplateRepository,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  /** 필터에 맞고 볼 수 있는 평가 원본(최근 수정 순) */
  async visible(actor: Subject, filter: ListFilter): Promise<AssessmentSource[]> {
    const where: Record<string, unknown>[] = [{ complianceAssessment: { isNot: null } }]
    const scope = readScope(actor)
    if (scope.kind === 'none') return []
    if (scope.kind === 'scoped')
      where.push({
        OR: [
          { authorId: scope.userId },
          { ownerId: scope.userId },
          { versions: { some: { participants: { some: { userId: scope.userId } } } } },
          {
            divisions: { some: { division: { code: { in: [...scope.approvedIn, ...scope.unapprovedIn] } } } },
          },
        ],
      })
    if (filter.campaignId === 'adhoc') where.push({ complianceAssessment: { campaignId: null } })
    else if (filter.campaignId) where.push({ complianceAssessment: { campaignId: filter.campaignId } })
    if (filter.division) where.push({ divisions: { some: { division: { code: filter.division } } } })
    if (filter.systemId) {
      const family = await this.store.systemFamily(filter.systemId)
      where.push({ complianceAssessment: { systemId: { in: family } } })
    }
    if (filter.needsReview)
      where.push({ versions: { some: { needsReviewSince: { not: null }, approvedAt: { not: null } } } })
    if (filter.overdueActions)
      where.push({
        complianceAssessment: {
          actions: {
            some: { status: { not: 'closed' }, dueOn: { lt: new Date(`${kstToday()}T00:00:00.000Z`) } },
          },
        },
      })
    if (filter.openActions)
      where.push({ complianceAssessment: { actions: { some: { status: { not: 'closed' } } } } })
    if (filter.from || filter.to)
      where.push({
        createdAt: {
          ...(filter.from ? { gte: new Date(`${filter.from}T00:00:00+09:00`) } : {}),
          ...(filter.to
            ? { lt: new Date(new Date(`${filter.to}T00:00:00+09:00`).getTime() + 86_400_000) }
            : {}),
        },
      })
    if (filter.groundCode) {
      const ground = await this.db.client.artifact.findUnique({
        where: { code: filter.groundCode },
        select: { id: true },
      })
      if (!ground) return []
      where.push({
        versions: {
          some: {
            status: { in: [...APPROVING] },
            complianceVersion: {
              judgmentGrounds: {
                some: {
                  groundArtifactId: ground.id,
                  ...(filter.groundItemNo !== undefined ? { groundItemNo: filter.groundItemNo } : {}),
                },
              },
              judgments: { some: { value: { in: ['noncompliant', 'exception'] } } },
            },
          },
        },
      })
    }
    if (filter.q?.trim()) {
      const q = filter.q.trim()
      where.push({
        OR: [
          { code: { contains: q.toUpperCase() } },
          { searchTitle: { contains: q, mode: 'insensitive' } },
          { complianceAssessment: { system: { name: { contains: q, mode: 'insensitive' } } } },
          { complianceAssessment: { campaign: { name: { contains: q, mode: 'insensitive' } } } },
        ],
      })
    }
    const sources = await this.views.sources({ AND: where })
    const today = kstToday()
    return sources
      .filter((s) => this.views.access(actor, s) !== null)
      .filter((s) => {
        const a = s.complianceAssessment
        if (!a) return false
        const stage = stageOf({
          discardedAt: a.discardedAt,
          artifact: { latestVersionNo: s.latestVersionNo, versions: s.versions },
        })
        if (filter.stage && stage !== filter.stage) return false
        if (filter.grade) {
          const approved = s.versions.find((v) => v.versionNo === s.approvedVersionNo)
          const grade = approved ? (approved.complianceVersion?.grade ?? 'none') : null
          if (filter.grade !== grade) return false
        }
        if (filter.overdue) {
          const done = s.approvedVersionNo !== null || stage === 'discarded'
          if (done || !a.campaign || a.campaign.dueOn.toISOString().slice(0, 10) >= today) return false
        }
        return true
      })
      .sort(
        (a, b) =>
          (b.versions.at(-1)?.updatedAt.getTime() ?? 0) - (a.versions.at(-1)?.updatedAt.getTime() ?? 0),
      )
  }

  /** 목록(FR-040): 영업은 결재 요청 이후 평가의 진행 모양만 */
  async search(actor: Subject, filter: ListFilter & { page: number; limit: number }) {
    const all = await this.visible(actor, filter)
    const page = all.slice((filter.page - 1) * filter.limit, filter.page * filter.limit)
    const full = page.filter((s) => this.views.access(actor, s) === 'full')
    const progress = await this.views.progress(page, { comments: false })
    return {
      items: progress.map((p) => ({ ...p, full: full.some((s) => s.code === p.code) })),
      total: all.length,
      page: filter.page,
      limit: filter.limit,
    }
  }

  /** 비교(FR-042): 같은 평가의 두 버전, 또는 같은 시스템 다른 평가의 현재 승인본 */
  async compare(
    actor: Subject,
    code: string,
    input: { from: number; to?: number | undefined; other?: string | undefined },
  ) {
    const left = await this.side(actor, code, input.from)
    let right
    if (input.other) {
      const { artifact } = await this.reader.visible(actor, input.other)
      const leftRow = await this.store.get((await this.reader.unchecked(code)).artifact.snapshot.id)
      const rightRow = await this.store.get(artifact.snapshot.id)
      if (artifact.snapshot.type !== 'CMP' || !rightRow || !leftRow)
        throw new DomainError('not-found', '비교할 평가 없음')
      const family = await this.store.systemFamily(leftRow.systemId)
      if (!family.includes(rightRow.systemId) && rightRow.systemId !== leftRow.systemId)
        throw new DomainError('validation', '같은 시스템의 평가만 비교할 수 있습니다', {
          errors: [{ field: 'other', message: '같은 시스템의 평가만 비교할 수 있습니다' }],
        })
      const versionNo = artifact.snapshot.approvedVersionNo ?? artifact.snapshot.latestVersionNo
      right = await this.side(actor, input.other, versionNo)
    } else {
      const { artifact } = await this.reader.visible(actor, code)
      right = await this.side(actor, code, input.to ?? artifact.snapshot.latestVersionNo)
    }
    const keys = [...new Set([...left.body.items.map((i) => i.key), ...right.body.items.map((i) => i.key)])]
    const valueOf = (side: typeof left, key: string) =>
      side.body.items.find((i) => i.key === key)?.judgment.value ?? null
    const has = (side: typeof left, key: string) => side.body.items.some((i) => i.key === key)
    const techNames = new Map(
      (
        await this.db.client.technology.findMany({
          where: {
            id: {
              in: [...left.body.technologies, ...right.body.technologies].map((t) => t.technologyId),
            },
          },
          select: { id: true, name: true },
        })
      ).map((t) => [t.id, t.name]),
    )
    const leftTech = new Set(left.body.technologies.map((t) => t.technologyId))
    const rightTech = new Set(right.body.technologies.map((t) => t.technologyId))
    return {
      from: { citation: left.citation, score: left.score },
      to: { citation: right.citation, score: right.score },
      items: keys.map((key) => {
        const before = has(left, key) ? valueOf(left, key) : null
        const after = has(right, key) ? valueOf(right, key) : null
        return {
          key,
          question: right.questionOf(key) || left.questionOf(key),
          before,
          after,
          change: !has(left, key)
            ? 'added'
            : !has(right, key)
              ? 'removed'
              : before === after
                ? 'same'
                : 'changed',
        }
      }),
      technologies: {
        added: [...rightTech].filter((id) => !leftTech.has(id)).map((id) => techNames.get(id) ?? id),
        removed: [...leftTech].filter((id) => !rightTech.has(id)).map((id) => techNames.get(id) ?? id),
      },
    }
  }

  /** 반출 기록(FR-050): 아키텍트·관리자. 감사를 남기고 워터마크 문구를 돌려준다 */
  async export(actor: Subject, code: string, versionNo?: number) {
    if (!actor.active || !(hasRole(actor, 'admin') || hasRole(actor, 'architect')))
      throw new DomainError('forbidden', '반출 권한 없음')
    const { artifact } = await this.reader.visible(actor, code)
    if (artifact.snapshot.type !== 'CMP') throw new DomainError('not-found', '평가 없음')
    const shown = versionNo ?? artifact.snapshot.approvedVersionNo ?? artifact.snapshot.latestVersionNo
    return this.stamp(actor, 'cmp_assessment.exported', { citation: formatCitation(code, shown) })
  }

  async stamp(actor: Subject, action: string, after: Record<string, unknown>) {
    const exportedAt = new Date()
    const exportId = randomUUID()
    await this.audit.record({
      action,
      targetType: 'export',
      targetId: exportId,
      after: { exportId, ...after },
    })
    const users = await this.reader.users([actor.userId])
    const exportedBy = userRef(users, actor.userId)
    const kst = new Date(exportedAt.getTime() + 9 * 3_600_000).toISOString().slice(0, 16).replace('T', ' ')
    return {
      exportedBy,
      exportedAt: exportedAt.toISOString(),
      watermark: `${exportedBy.name} · ${kst} KST · 대외비`,
    }
  }

  private async side(actor: Subject, code: string, versionNo: number) {
    const { artifact, versions } = await this.reader.visible(actor, code)
    const version = versions.find((v) => v.versionNo === versionNo)
    if (!version || artifact.snapshot.type !== 'CMP') throw new DomainError('not-found', '버전 없음')
    const meta = await this.store.version(version.id)
    if (!meta) throw new DomainError('not-found', '평가 버전 없음')
    const templateVersion = await this.templates.version(meta.templateVersionId)
    if (!templateVersion) throw new DomainError('not-found', '평가표 없음')
    const body: CmpBody = checkBody(
      version.body,
      templateVersion.items.map((i) => i.no),
    )
    const rule = rulesOf(templateVersion.items)
    const computed = scoreOfBody(body, rule, templateVersion.passThreshold)
    const score = meta.approvedAt
      ? { rate: meta.rate, grade: meta.grade, counts: meta.counts ?? computed.counts }
      : computed
    const byNo = new Map(templateVersion.items.map((i) => [i.no, i]))
    const baselineOf = new Map(body.baselineItems.map((b) => [`B-${b.no}`, b]))
    return {
      citation: formatCitation(code, versionNo),
      body,
      score: { ...score, passThreshold: templateVersion.passThreshold },
      questionOf: (key: string) =>
        isBaselineKey(key) ? (baselineOf.get(key)?.citation ?? key) : (byNo.get(keyNo(key))?.question ?? ''),
    }
  }
}
