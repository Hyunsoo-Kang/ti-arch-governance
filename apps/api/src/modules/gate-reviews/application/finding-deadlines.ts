import { Inject, Injectable } from '@nestjs/common'
import { InboxService } from '../../inbox/index.js'
import { FINDING_STORE, type FindingStore } from './finding.store.js'
import { findingLink, REV_FINDING_DUE } from './findings.service.js'

const REMIND_DAYS = 3

/**
 * 지적사항 기한 임박 알림(FR-036, research R11). Vercel Cron이 매일 08:00 KST에 부른다.
 * 기한이 3일 안으로 들어온 열린 지적사항마다 담당자에게 한 번만 알린다(remindedAt으로 멱등).
 * 기한 초과는 할 일 dueAt으로 내 할 일 맨 위에 보이므로 따로 알리지 않는다.
 */
@Injectable()
export class FindingDeadlines {
  constructor(
    @Inject(FINDING_STORE) private readonly findings: FindingStore,
    @Inject(InboxService) private readonly inbox: InboxService,
  ) {}

  async run(now = new Date()): Promise<{ reminded: number }> {
    const todayKst = new Date(now.getTime() + 9 * 3_600_000).toISOString().slice(0, 10)
    const until = new Date(`${todayKst}T00:00:00.000Z`)
    until.setUTCDate(until.getUTCDate() + REMIND_DAYS)
    const due = await this.findings.dueSoon(until)
    for (const finding of due) {
      await this.inbox.notify({
        recipientId: finding.assigneeId,
        kind: REV_FINDING_DUE,
        title: `${finding.code} F-${finding.no} 지적사항 기한이 ${finding.dueOn?.toISOString().slice(0, 10)}입니다: ${finding.title}`,
        link: findingLink(finding.code, finding.no),
      })
      await this.findings.update(finding.id, { remindedAt: now })
    }
    return { reminded: due.length }
  }
}
