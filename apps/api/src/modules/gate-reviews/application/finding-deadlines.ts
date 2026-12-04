import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import { isoDay, kstToday } from '../../../shared/time/date.js'
import { InboxService } from '../../inbox/index.js'
import { FINDING_STORE, type FindingStore } from './finding.store.js'
import { findingLink, REV_FINDING_DUE } from './findings.service.js'

const REMIND_DAYS = 3

/**
 * 지적사항 기한 임박 알림(FR-036, research R11). Vercel Cron이 매일 08:00 KST에 부른다.
 * 기한이 3일 안으로 들어온 열린 지적사항마다 담당자에게 한 번만 알린다. 행마다 자기 트랜잭션에서 remindedAt을
 * 먼저 선점하고 알림을 만든다 — 겹친 실행은 선점에 져서 건너뛰고, 알림이 실패하면 선점도 롤백돼 다음 실행이 다시 집는다.
 * 기한 초과는 할 일 dueAt으로 내 할 일 맨 위에 보이므로 따로 알리지 않는다.
 */
@Injectable()
export class FindingDeadlines {
  constructor(
    @Inject(FINDING_STORE) private readonly findings: FindingStore,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(Database) private readonly db: Database,
  ) {}

  async run(now = new Date()): Promise<{ reminded: number }> {
    const todayKst = kstToday(now)
    const until = new Date(`${todayKst}T00:00:00.000Z`)
    until.setUTCDate(until.getUTCDate() + REMIND_DAYS)
    const due = await this.findings.dueSoon(until)
    let reminded = 0
    for (const finding of due)
      await this.db.transaction(async () => {
        if (!(await this.findings.claimReminder(finding.id, now))) return
        await this.inbox.notify({
          recipientId: finding.assigneeId,
          kind: REV_FINDING_DUE,
          title: `${finding.code} F-${finding.no} 지적사항 기한이 ${isoDay(finding.dueOn)}입니다: ${finding.title}`,
          link: findingLink(finding.code, finding.no),
        })
        reminded += 1
      })
    return { reminded }
  }
}
