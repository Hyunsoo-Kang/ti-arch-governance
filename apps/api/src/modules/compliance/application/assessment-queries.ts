import { randomUUID } from 'node:crypto'
import type { Prisma } from '../../../generated/prisma/client.js'
import { Inject, Injectable } from '@nestjs/common'
import { canExport, readScope, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { isoDay, kstDayStartOf, kstMinute, kstToday } from '../../../shared/time/date.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactReader, formatCitation, userRef } from '../../artifacts/index.js'
import { rulesOf } from '../domain/answers.js'
import { checkBody, type CmpBody, isBaselineKey, keyNo } from '../domain/cmp-body.js'
import { AssessmentRepository } from '../infrastructure/prisma-assessment.repository.js'
import { TemplateRepository } from '../infrastructure/prisma-template.repository.js'
import { addDays } from '../domain/exception.js'
import type { AssessmentSource } from './assessment-source.js'
import { scoreView } from './assessment-score.js'
import { AssessmentViews } from './assessment-views.js'
import { CLOSED_ACTION } from '../domain/action.js'
import { stageOf } from '../domain/stage.js'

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

const APPROVED_STATUSES = ['approved', 'waived'] as const

interface CompareSide {
  citation: string
  body: CmpBody
  score: ReturnType<typeof scoreView>
  questionOf: (key: string) => string
}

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
    const scope = readScope(actor)
    if (scope.kind === 'none') return []
    const ground = filter.groundCode
      ? await this.groundCondition(filter.groundCode, filter.groundItemNo)
      : null
    if (ground === undefined) return []
    const where: Prisma.ArtifactWhereInput[] = [
      { complianceAssessment: { isNot: null } },
      ...(scope.kind === 'scoped' ? [scopedCondition(scope)] : []),
      ...(filter.systemId ? [await this.systemCondition(filter.systemId)] : []),
      ...plainConditions(filter),
      ...(ground ? [ground] : []),
    ]
    const sources = await this.views.sources({ AND: where })
    const today = kstToday()
    return sources
      .filter((s) => this.views.access(actor, s) !== null)
      .filter((s) => matchesComputed(s, filter, today))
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
    const right = input.other
      ? await this.otherSide(actor, code, input.other)
      : await this.side(
          actor,
          code,
          input.to ?? (await this.reader.visible(actor, code)).artifact.snapshot.latestVersionNo,
        )
    const techNames = await this.technologyNames([...left.body.technologies, ...right.body.technologies])
    const leftTech = new Set(left.body.technologies.map((t) => t.technologyId))
    const rightTech = new Set(right.body.technologies.map((t) => t.technologyId))
    return {
      from: { citation: left.citation, score: left.score },
      to: { citation: right.citation, score: right.score },
      items: compareItems(left, right),
      technologies: {
        added: [...rightTech].filter((id) => !leftTech.has(id)).map((id) => techNames.get(id) ?? id),
        removed: [...leftTech].filter((id) => !rightTech.has(id)).map((id) => techNames.get(id) ?? id),
      },
    }
  }

  /** 반출 기록(FR-050): 아키텍트·관리자. 감사를 남기고 워터마크 문구를 돌려준다 */
  async export(actor: Subject, code: string, versionNo?: number) {
    if (!canExport(actor)) throw new DomainError('forbidden', '반출 권한 없음')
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
    const kst = kstMinute(exportedAt)
    return {
      exportedBy,
      exportedAt: exportedAt.toISOString(),
      watermark: `${exportedBy.name} · ${kst} KST · 대외비`,
    }
  }

  private async side(actor: Subject, code: string, versionNo: number): Promise<CompareSide> {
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
    const byNo = new Map(templateVersion.items.map((i) => [i.no, i]))
    const baselineOf = new Map(body.baselineItems.map((b) => [`B-${b.no}`, b]))
    return {
      citation: formatCitation(code, versionNo),
      body,
      score: scoreView(meta, body, rulesOf(templateVersion.items), templateVersion.passThreshold),
      questionOf: (key: string) =>
        isBaselineKey(key) ? (baselineOf.get(key)?.citation ?? key) : (byNo.get(keyNo(key))?.question ?? ''),
    }
  }

  /** 같은 시스템(병합 포함) 다른 평가의 현재 승인본, 없으면 최신 버전 */
  private async otherSide(actor: Subject, code: string, other: string): Promise<CompareSide> {
    const { artifact } = await this.reader.visible(actor, other)
    const leftRow = await this.store.get((await this.reader.unchecked(code)).artifact.snapshot.id)
    const rightRow = await this.store.get(artifact.snapshot.id)
    if (artifact.snapshot.type !== 'CMP' || !rightRow || !leftRow)
      throw new DomainError('not-found', '비교할 평가 없음')
    const family = await this.store.systemFamily(leftRow.systemId)
    if (!family.includes(rightRow.systemId) && rightRow.systemId !== leftRow.systemId)
      throw new DomainError('validation', '같은 시스템의 평가만 비교할 수 있습니다', {
        errors: [{ field: 'other', message: '같은 시스템의 평가만 비교할 수 있습니다' }],
      })
    return this.side(actor, other, artifact.snapshot.approvedVersionNo ?? artifact.snapshot.latestVersionNo)
  }

  private async technologyNames(
    technologies: readonly { technologyId: string }[],
  ): Promise<Map<string, string>> {
    const rows = await this.db.client.technology.findMany({
      where: { id: { in: technologies.map((t) => t.technologyId) } },
      select: { id: true, name: true },
    })
    return new Map(rows.map((t) => [t.id, t.name]))
  }

  private async systemCondition(systemId: string): Promise<Prisma.ArtifactWhereInput> {
    const family = await this.store.systemFamily(systemId)
    return { complianceAssessment: { systemId: { in: family } } }
  }

  /** 근거 필터(평가 근거 화면): 승인본에서 그 근거로 미준수·예외 판정한 평가. 근거가 없으면 undefined */
  private async groundCondition(
    groundCode: string,
    groundItemNo: number | undefined,
  ): Promise<Prisma.ArtifactWhereInput | undefined> {
    const ground = await this.db.client.artifact.findUnique({
      where: { code: groundCode },
      select: { id: true },
    })
    if (!ground) return undefined
    return {
      versions: {
        some: {
          status: { in: [...APPROVED_STATUSES] },
          complianceVersion: {
            judgmentGrounds: {
              some: {
                groundArtifactId: ground.id,
                ...(groundItemNo !== undefined ? { groundItemNo } : {}),
              },
            },
            judgments: { some: { value: { in: ['noncompliant', 'exception'] } } },
          },
        },
      },
    }
  }
}

function scopedCondition(scope: {
  userId: string
  approvedIn: readonly string[]
  unapprovedIn: readonly string[]
}): Prisma.ArtifactWhereInput {
  return {
    OR: [
      { authorId: scope.userId },
      { ownerId: scope.userId },
      { versions: { some: { participants: { some: { userId: scope.userId } } } } },
      { divisions: { some: { division: { code: { in: [...scope.approvedIn, ...scope.unapprovedIn] } } } } },
    ],
  }
}

function plainConditions(filter: ListFilter): Prisma.ArtifactWhereInput[] {
  const where: Prisma.ArtifactWhereInput[] = []
  if (filter.campaignId === 'adhoc') where.push({ complianceAssessment: { campaignId: null } })
  else if (filter.campaignId) where.push({ complianceAssessment: { campaignId: filter.campaignId } })
  if (filter.division) where.push({ divisions: { some: { division: { code: filter.division } } } })
  if (filter.needsReview)
    where.push({ versions: { some: { needsReviewSince: { not: null }, approvedAt: { not: null } } } })
  if (filter.overdueActions)
    where.push({
      complianceAssessment: {
        actions: {
          some: { status: { not: CLOSED_ACTION }, dueOn: { lt: new Date(`${kstToday()}T00:00:00.000Z`) } },
        },
      },
    })
  if (filter.openActions)
    where.push({ complianceAssessment: { actions: { some: { status: { not: CLOSED_ACTION } } } } })
  if (filter.from || filter.to)
    where.push({
      createdAt: {
        ...(filter.from ? { gte: kstDayStartOf(filter.from) } : {}),
        ...(filter.to ? { lt: kstDayStartOf(addDays(filter.to, 1)) } : {}),
      },
    })
  const q = filter.q?.trim()
  if (q)
    where.push({
      OR: [
        { code: { contains: q.toUpperCase() } },
        { searchTitle: { contains: q, mode: 'insensitive' } },
        { complianceAssessment: { system: { name: { contains: q, mode: 'insensitive' } } } },
        { complianceAssessment: { campaign: { name: { contains: q, mode: 'insensitive' } } } },
      ],
    })
  return where
}

/** 저장하지 않고 계산하는 조건: 단계·등급·마감 지남 */
function matchesComputed(s: AssessmentSource, filter: ListFilter, today: string): boolean {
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
    if (done || !a.campaign || isoDay(a.campaign.dueOn) >= today) return false
  }
  return true
}

type CompareChange = 'same' | 'changed' | 'added' | 'removed'

function compareItems(left: CompareSide, right: CompareSide) {
  const keys = [...new Set([...left.body.items.map((i) => i.key), ...right.body.items.map((i) => i.key)])]
  const valueOf = (side: CompareSide, key: string) => {
    const item = side.body.items.find((i) => i.key === key)
    return item ? (item.judgment.value ?? null) : null
  }
  return keys.map((key) => {
    const inLeft = left.body.items.some((i) => i.key === key)
    const inRight = right.body.items.some((i) => i.key === key)
    const before = valueOf(left, key)
    const after = valueOf(right, key)
    const change: CompareChange = !inLeft
      ? 'added'
      : !inRight
        ? 'removed'
        : before === after
          ? 'same'
          : 'changed'
    return { key, question: right.questionOf(key) || left.questionOf(key), before, after, change }
  })
}
