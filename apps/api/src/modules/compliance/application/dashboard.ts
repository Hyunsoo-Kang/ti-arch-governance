import { Inject, Injectable } from '@nestjs/common'
import { type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { isoDay, kstToday } from '../../../shared/time/date.js'
import { ArtifactReader, userRef, type UserRefView } from '../../artifacts/index.js'
import { addDays, EXCEPTION_NOTICE_DAYS, isExpired } from '../domain/exception.js'
import { AssessmentRepository } from '../infrastructure/prisma-assessment.repository.js'
import { seesDivision, seesProgressOnly } from './access.js'
import { AssessmentQueries, type ListFilter } from './assessment-queries.js'
import type { AssessmentSource } from './assessment-source.js'
import { AssessmentViews } from './assessment-views.js'
import { CampaignsService } from './campaigns.service.js'
import { CLOSED_ACTION, isOverdueAction } from '../domain/action.js'
import { isCompletedStage, stageOf } from '../domain/stage.js'

type Grades = { compliant: number; partial: number; noncompliant: number; none: number }
const emptyGrades = (): Grades => ({ compliant: 0, partial: 0, noncompliant: 0, none: 0 })

/**
 * 현황판·시스템 화면·근거 역조회·회차 요약(US7, FR-043·FR-044·FR-047·FR-050, research C12·C20). 볼 수 있는 평가만 집계하고,
 * 영업에게는 숫자와 진행 모양만 준다(사유·조치 내용 없음).
 */
@Injectable()
export class ComplianceDashboard {
  constructor(
    @Inject(AssessmentQueries) private readonly queries: AssessmentQueries,
    @Inject(AssessmentViews) private readonly views: AssessmentViews,
    @Inject(AssessmentRepository) private readonly store: AssessmentRepository,
    @Inject(CampaignsService) private readonly campaigns: CampaignsService,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(Database) private readonly db: Database,
  ) {}

  async dashboard(
    actor: Subject,
    filter: { campaignId?: string; from?: string; to?: string; division?: string },
  ) {
    const list: ListFilter = {
      campaignId: filter.campaignId ?? (filter.from || filter.to ? 'adhoc' : undefined),
      division: filter.division,
      from: filter.from,
      to: filter.to,
    }
    const sources = await this.queries.visible(actor, list)
    const summary = this.summarize(sources)
    const byDivision = new Map<string, AssessmentSource[]>()
    for (const s of sources) {
      const d = s.divisions[0]?.division.code ?? 'COMMON'
      byDivision.set(d, [...(byDivision.get(d) ?? []), s])
    }
    const approvedIds = this.approvedVersionIds(sources)
    const salesOnly = sources.every((s) => this.views.access(actor, s) === 'progress') && sources.length > 0
    return {
      ...summary,
      byDivision: [...byDivision.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([division, rows]) => ({ division, ...this.summarize(rows) })),
      topGrounds: await this.topGrounds(approvedIds),
      expiringExceptions: await this.exceptions(sources, { expiringOnly: true, withReason: !salesOnly }),
      overdueActions: await this.actions(sources, { overdueOnly: true, withTitle: !salesOnly }),
    }
  }

  /** 시스템 화면(FR-044): 회차별 승인 평가 추이, 유효 예외, 열린 시정 조치(병합 시스템 포함) */
  async system(actor: Subject, systemId: string) {
    const system = await this.store.system(systemId)
    if (!system) throw new DomainError('not-found', '시스템 없음')
    if (!seesDivision(actor, system.divisionCode))
      throw new DomainError('forbidden', '이 부문 정보를 볼 권한 없음')
    const sources = await this.queries.visible(actor, { systemId: system.id })
    const salesOnly = seesProgressOnly(actor, system.divisionCode)
    const approved = sources
      .filter((s) => s.approvedVersionNo !== null)
      .sort(
        (a, b) =>
          (a.versions.find((v) => v.versionNo === a.approvedVersionNo)?.approvedAt?.getTime() ?? 0) -
          (b.versions.find((v) => v.versionNo === b.approvedVersionNo)?.approvedAt?.getTime() ?? 0),
      )
    return {
      system: { id: system.id, name: system.name, division: system.divisionCode, originalName: null },
      trend: await this.views.progress(approved),
      inProgress: await this.views.progress(sources.filter((s) => s.approvedVersionNo === null)),
      exceptions: (await this.exceptions(sources, { expiringOnly: false, withReason: !salesOnly })).filter(
        (e) => e.valid,
      ),
      actions: await this.actions(sources, { overdueOnly: false, withTitle: !salesOnly }),
    }
  }

  /** 원칙·기준선 항목 역조회(FR-047): 현재 승인 평가 중 미준수·예외 승인 판정 */
  async grounds(
    actor: Subject,
    code: string,
    filter: { itemNo?: number; value?: 'noncompliant' | 'exception' },
  ) {
    const ground = await this.db.client.artifact.findUnique({ where: { code }, select: { id: true } })
    if (!ground) throw new DomainError('not-found', '근거 없음')
    const sources = await this.queries.visible(actor, {})
    const approvedIds = this.approvedVersionIds(sources)
    const rows = await this.db.client.complianceJudgmentGround.findMany({
      where: {
        versionId: { in: [...approvedIds.keys()] },
        groundArtifactId: ground.id,
        ...(filter.itemNo !== undefined ? { groundItemNo: filter.itemNo } : {}),
      },
      select: { versionId: true, itemKey: true, groundVersionNo: true },
    })
    const judgments = await this.db.client.complianceJudgment.findMany({
      where: {
        versionId: { in: [...new Set(rows.map((r) => r.versionId))] },
        value: { in: ['noncompliant', 'exception'] },
      },
      select: { versionId: true, itemKey: true, value: true },
    })
    const valueOf = new Map(judgments.map((j) => [`${j.versionId}|${j.itemKey}`, j.value]))
    const hits = rows.flatMap((r) => {
      const value = valueOf.get(`${r.versionId}|${r.itemKey}`)
      return value === 'noncompliant' || value === 'exception' ? [{ ...r, value }] : []
    })
    const progress = await this.views.progress(
      sources.filter((s) => hits.some((h) => approvedIds.get(h.versionId) === s.code)),
    )
    const byCode = new Map(progress.map((p) => [p.code, p]))
    return {
      noncompliant: hits.filter((h) => h.value === 'noncompliant').length,
      exception: hits.filter((h) => h.value === 'exception').length,
      items: hits
        .filter((h) => !filter.value || h.value === filter.value)
        .flatMap((h) => {
          const assessment = byCode.get(approvedIds.get(h.versionId) ?? '')
          return assessment
            ? [{ assessment, itemKey: h.itemKey, value: h.value, groundVersionNo: h.groundVersionNo }]
            : []
        }),
    }
  }

  /** 회차 요약 인쇄 데이터(FR-050): 부문별 등급·준수율 표 */
  async campaignSummary(actor: Subject, id: string) {
    const campaign = await this.campaigns.get(actor, id)
    const sources = await this.queries.visible(actor, { campaignId: id })
    const byDivision = new Map<string, AssessmentSource[]>()
    for (const s of sources) {
      const d = s.divisions[0]?.division.code ?? 'COMMON'
      byDivision.set(d, [...(byDivision.get(d) ?? []), s])
    }
    return {
      campaign,
      divisions: [...byDivision.entries()].map(([division, rows]) => {
        const s = this.summarize(rows)
        return { division, progress: s.progress, grades: s.grades, averageRate: s.averageRate }
      }),
      rows: await this.views.progress(sources),
      stamp: await this.queries.stamp(actor, 'cmp_campaign.exported', { campaignId: id }),
    }
  }

  private summarize(sources: readonly AssessmentSource[]) {
    const progress: Record<string, number> = {}
    const grades = emptyGrades()
    const rates: number[] = []
    let incompleteAtClose = 0
    for (const s of sources) {
      const a = s.complianceAssessment
      const stage = stageOf({
        discardedAt: a?.discardedAt ?? null,
        artifact: { latestVersionNo: s.latestVersionNo, versions: s.versions },
      })
      if (stage === 'discarded') continue
      progress[stage] = (progress[stage] ?? 0) + 1
      const approved = s.versions.find((v) => v.versionNo === s.approvedVersionNo)
      if (approved) {
        const grade = approved.complianceVersion?.grade ?? null
        grades[grade ?? 'none'] += 1
        if (approved.complianceVersion?.rate !== null && approved.complianceVersion?.rate !== undefined)
          rates.push(approved.complianceVersion.rate)
      } else if (a?.campaign && !isCompletedStage(stage) && isoDay(a.campaign.dueOn) < kstToday())
        incompleteAtClose += 1
    }
    return {
      progress,
      total: Object.values(progress).reduce((n, v) => n + v, 0),
      incompleteAtClose,
      grades,
      averageRate: rates.length === 0 ? null : Math.round(rates.reduce((n, v) => n + v, 0) / rates.length),
    }
  }

  /** 현재 승인 버전 id → 평가 코드 */
  private approvedVersionIds(sources: readonly AssessmentSource[]): Map<string, string> {
    const map = new Map<string, string>()
    for (const s of sources) {
      const approved = s.versions.find((v) => v.versionNo === s.approvedVersionNo)
      if (approved && !s.complianceAssessment?.discardedAt) map.set(approved.id, s.code)
    }
    return map
  }

  /** 미준수 상위 근거 10개(FR-043, research C12) */
  private async topGrounds(approvedIds: Map<string, string>) {
    if (approvedIds.size === 0) return []
    const judgments = await this.db.client.complianceJudgment.findMany({
      where: { versionId: { in: [...approvedIds.keys()] }, value: 'noncompliant' },
      select: { versionId: true, itemKey: true },
    })
    const keys = new Set(judgments.map((j) => `${j.versionId}|${j.itemKey}`))
    const grounds = await this.db.client.complianceJudgmentGround.findMany({
      where: { versionId: { in: [...new Set(judgments.map((j) => j.versionId))] } },
      select: { versionId: true, itemKey: true, groundArtifactId: true, groundItemNo: true },
    })
    const counts = new Map<string, { artifactId: string; itemNo: number; count: number }>()
    for (const g of grounds) {
      if (!keys.has(`${g.versionId}|${g.itemKey}`)) continue
      const key = `${g.groundArtifactId}|${g.groundItemNo}`
      const entry = counts.get(key) ?? { artifactId: g.groundArtifactId, itemNo: g.groundItemNo, count: 0 }
      entry.count += 1
      counts.set(key, entry)
    }
    const top = [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 10)
    const artifacts = await this.db.client.artifact.findMany({
      where: { id: { in: top.map((t) => t.artifactId) } },
      select: { id: true, code: true, approvedTitle: true },
    })
    const byId = new Map(artifacts.map((a) => [a.id, a]))
    return top.flatMap((t) => {
      const a = byId.get(t.artifactId)
      return a
        ? [
            {
              code: a.code,
              itemNo: t.itemNo === 0 ? null : t.itemNo,
              label: t.itemNo === 0 ? a.code : `${a.code} #${t.itemNo}`,
              title: a.approvedTitle,
              count: t.count,
            },
          ]
        : []
    })
  }

  private async exceptions(
    sources: readonly AssessmentSource[],
    options: { expiringOnly: boolean; withReason: boolean },
  ) {
    const today = kstToday()
    const result = []
    for (const s of sources) {
      const approved = s.versions.find((v) => v.versionNo === s.approvedVersionNo)
      if (!approved || s.complianceAssessment?.discardedAt) continue
      const rows = await this.views.exceptionRows(s.code, approved.id, options.withReason)
      for (const r of rows) {
        if (
          options.expiringOnly &&
          !(
            r.expiringSoon ||
            (r.expiresOn !== null &&
              isExpired(r.expiresOn, today) &&
              r.expiresOn >= addDays(today, -EXCEPTION_NOTICE_DAYS))
          )
        )
          continue
        result.push(r)
      }
    }
    return result.sort((a, b) => (a.expiresOn ?? '9999').localeCompare(b.expiresOn ?? '9999'))
  }

  private async actions(
    sources: readonly AssessmentSource[],
    options: { overdueOnly: boolean; withTitle: boolean },
  ) {
    const today = kstToday()
    const codeOf = new Map(sources.map((s) => [s.id, s.code]))
    const rows = await this.db.client.complianceAction.findMany({
      where: {
        assessmentId: { in: [...codeOf.keys()] },
        status: { not: CLOSED_ACTION },
        ...(options.overdueOnly ? { dueOn: { lt: new Date(`${today}T00:00:00.000Z`) } } : {}),
      },
      orderBy: { dueOn: 'asc' },
    })
    const users = options.withTitle
      ? await this.reader.users(rows.map((r) => r.assigneeId))
      : new Map<string, UserRefView>()
    return rows.map((r) => ({
      assessmentCode: codeOf.get(r.assessmentId) ?? '',
      no: r.no,
      title: options.withTitle ? r.title : null,
      status: r.status,
      assignee: options.withTitle ? userRef(users, r.assigneeId) : null,
      dueOn: isoDay(r.dueOn),
      overdue: isOverdueAction(r.status, isoDay(r.dueOn), today),
    }))
  }
}
