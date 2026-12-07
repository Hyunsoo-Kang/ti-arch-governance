import { webLinks } from '@tig/rules'
import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import { isoDay, kstToday } from '../../../shared/time/date.js'
import { ArtifactReader } from '../../artifacts/index.js'
import { InboxService } from '../../inbox/index.js'
import {
  ACTION_NOTICE_DAYS,
  addDays,
  CAMPAIGN_NOTICE_DAYS,
  EXCEPTION_NOTICE_DAYS,
} from '../domain/exception.js'
import { CLOSED_ACTION } from '../domain/action.js'
import {
  assessmentLink,
  CMP_ACTION_DUE,
  CMP_DUE,
  CMP_EXCEPTION_EXPIRED,
  CMP_EXCEPTION_EXPIRING,
} from './kinds.js'

const dateOf = (day: string): Date => new Date(`${day}T00:00:00.000Z`)

/**
 * 기한·만료 알림(US10, FR-026·FR-048, research C17). Vercel Cron이 매일 08:20 KST에 부른다. 모든 알림은 *_at 열로 한 번만
 * 보낸다(멱등). 기한 초과 표시는 요청 시점에 계산한다.
 */
@Injectable()
export class ComplianceDeadlines {
  constructor(
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(Database) private readonly db: Database,
  ) {}

  async run(now = new Date()) {
    const today = kstToday(now)
    return {
      campaignDue: await this.campaignDue(today, now),
      actionDue: await this.actionDue(today, now),
      actionOverdue: await this.actionOverdue(today, now),
      exceptionExpiring: await this.exceptionExpiring(today, now),
      exceptionExpired: await this.exceptionExpired(today, now),
    }
  }

  /**
   * 행 하나를 자기 트랜잭션에서 처리한다: *_at 열을 비어 있을 때만 채워 선점하고(claim이 1을 돌려줄 때만) 알린다.
   * 하루치를 한 트랜잭션에 묶으면 시간 초과로 통째 롤백되고, Cron이 겹쳐 돌면 같은 알림이 두 번 간다.
   */
  private async eachOnce<T>(rows: readonly T[], each: (row: T) => Promise<boolean>): Promise<number> {
    let sent = 0
    for (const row of rows) if (await this.db.transaction(() => each(row))) sent++
    return sent
  }

  /** 회차 마감 7일 전: 미제출 자가 점검 담당·미승인 평가 담당에게 알림 1회 */
  private async campaignDue(today: string, now: Date): Promise<number> {
    const rows = await this.db.client.complianceAssessment.findMany({
      where: {
        dueRemindedAt: null,
        discardedAt: null,
        campaign: {
          status: 'open',
          dueOn: { lte: dateOf(addDays(today, CAMPAIGN_NOTICE_DAYS)), gte: dateOf(today) },
        },
        artifact: { approvedVersionNo: null, lifecycle: 'active' },
      },
      select: {
        artifactId: true,
        assessorId: true,
        selfCheckerId: true,
        campaign: { select: { name: true, dueOn: true } },
        artifact: {
          select: {
            code: true,
            latestVersionNo: true,
            versions: {
              select: { versionNo: true, complianceVersion: { select: { selfSubmittedAt: true } } },
            },
          },
        },
      },
    })
    return this.eachOnce(rows, async (row) => {
      const claimed = await this.db.client.complianceAssessment.updateMany({
        where: { artifactId: row.artifactId, dueRemindedAt: null },
        data: { dueRemindedAt: now },
      })
      if (claimed.count !== 1) return false
      const latest = row.artifact.versions.find((v) => v.versionNo === row.artifact.latestVersionNo)
      const recipients = new Set([row.assessorId])
      if (row.selfCheckerId && !latest?.complianceVersion?.selfSubmittedAt) recipients.add(row.selfCheckerId)
      for (const userId of recipients)
        await this.inbox.notify({
          recipientId: userId,
          kind: CMP_DUE,
          title: `${row.artifact.code} ${row.campaign?.name ?? ''} 평가 마감이 ${isoDay(row.campaign?.dueOn ?? now)}입니다`,
          link: assessmentLink(row.artifact.code),
        })
      return true
    })
  }

  /** 시정 조치 기한 3일 전: 담당자에게 알림 1회 */
  private async actionDue(today: string, now: Date): Promise<number> {
    const rows = await this.db.client.complianceAction.findMany({
      where: {
        status: { not: CLOSED_ACTION },
        remindedAt: null,
        dueOn: { lte: dateOf(addDays(today, ACTION_NOTICE_DAYS)), gte: dateOf(today) },
      },
      include: { assessment: { select: { artifact: { select: { code: true } } } } },
    })
    return this.eachOnce(rows, async (row) => {
      const claimed = await this.db.client.complianceAction.updateMany({
        where: { id: row.id, remindedAt: null },
        data: { remindedAt: now },
      })
      if (claimed.count !== 1) return false
      const code = row.assessment.artifact.code
      await this.inbox.notify({
        recipientId: row.assigneeId,
        kind: CMP_ACTION_DUE,
        title: `${code} A-${row.no} 시정 조치 기한이 ${isoDay(row.dueOn)}입니다: ${row.title}`,
        link: webLinks.action(code, row.no),
      })
      return true
    })
  }

  /** 시정 조치 기한 지남: 담당자 할 일 1회 */
  private async actionOverdue(today: string, now: Date): Promise<number> {
    const rows = await this.db.client.complianceAction.findMany({
      where: { status: { not: CLOSED_ACTION }, overdueAt: null, dueOn: { lt: dateOf(today) } },
      include: { assessment: { select: { artifactId: true, artifact: { select: { code: true } } } } },
    })
    return this.eachOnce(rows, async (row) => {
      const claimed = await this.db.client.complianceAction.updateMany({
        where: { id: row.id, overdueAt: null },
        data: { overdueAt: now },
      })
      if (claimed.count !== 1) return false
      const code = row.assessment.artifact.code
      await this.inbox.assign({
        assigneeId: row.assigneeId,
        kind: CMP_ACTION_DUE,
        sourceArtifactId: row.assessment.artifactId,
        reason: '시정 조치 기한 지남',
        title: `${code} A-${row.no} 시정 조치 기한(${isoDay(row.dueOn)})이 지났습니다: ${row.title}`,
        link: webLinks.action(code, row.no),
        dueAt: row.dueOn,
      })
      return true
    })
  }

  /** 현재 승인본의 예외 중 만료 30일 전: 평가 담당에게 알림 1회 */
  private async exceptionExpiring(today: string, now: Date): Promise<number> {
    const rows = await this.currentExceptions({
      expiringNotifiedAt: null,
      expiresOn: { lte: dateOf(addDays(today, EXCEPTION_NOTICE_DAYS)), gte: dateOf(today) },
    })
    return this.eachOnce(rows, async (row) => {
      const claimed = await this.db.client.complianceException.updateMany({
        where: { id: row.id, expiringNotifiedAt: null },
        data: { expiringNotifiedAt: now },
      })
      if (claimed.count !== 1) return false
      await this.inbox.notify({
        recipientId: row.assessment.assessorId,
        kind: CMP_EXCEPTION_EXPIRING,
        title: `${row.code} ${row.itemKey} 예외가 ${isoDay(row.expiresOn ?? now)}에 만료됩니다`,
        link: assessmentLink(row.code),
      })
      return true
    })
  }

  /** 만료일이 지난 예외: 평가 담당 할 일 1회 */
  private async exceptionExpired(today: string, now: Date): Promise<number> {
    const rows = await this.currentExceptions({ expiredAt: null, expiresOn: { lt: dateOf(today) } })
    return this.eachOnce(rows, async (row) => {
      const claimed = await this.db.client.complianceException.updateMany({
        where: { id: row.id, expiredAt: null },
        data: { expiredAt: now },
      })
      if (claimed.count !== 1) return false
      await this.inbox.assign({
        assigneeId: row.assessment.assessorId,
        kind: CMP_EXCEPTION_EXPIRED,
        sourceArtifactId: row.assessmentId,
        reason: '예외 만료',
        title: `${row.code} ${row.itemKey} 예외가 만료되었습니다(${isoDay(row.expiresOn ?? now)}). 재평가를 검토해 주세요`,
        link: assessmentLink(row.code),
      })
      return true
    })
  }

  /** 그 평가의 현재 승인본에 속한 예외만 */
  private async currentExceptions(where: Record<string, unknown>) {
    const rows = await this.db.client.complianceException.findMany({
      where: { ...where, kind: 'own', assessment: { discardedAt: null } },
      include: {
        assessment: {
          select: {
            assessorId: true,
            artifact: { select: { code: true, approvedVersionNo: true, lifecycle: true } },
          },
        },
      },
    })
    const result = []
    for (const row of rows) {
      const located = await this.reader.locate(row.versionId)
      const artifact = row.assessment.artifact
      if (!located || artifact.lifecycle !== 'active' || artifact.approvedVersionNo !== located.versionNo)
        continue
      result.push({ ...row, code: artifact.code })
    }
    return result
  }
}
