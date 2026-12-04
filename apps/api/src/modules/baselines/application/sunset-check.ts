import { webLinks } from '@tig/rules'
import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import { kstToday } from '../../../shared/time/date.js'
import { ArtifactKernel, formatCitation } from '../../artifacts/index.js'
import { InboxService } from '../../inbox/index.js'
import { TechnologyService } from '../../taxonomy/index.js'
import { parseBody } from '../domain/baseline-body.js'
import { overdueItems } from '../domain/sunset.js'
import { BASELINE_WORK } from './baseline-work-kinds.js'

/** 퇴출 기한 경과 검사(B10). 매일 Vercel Cron이 부른다. 같은 항목은 한 번만 알린다(버전마다 자기 트랜잭션, 알림 기록 선점 후 표시·할 일). */
@Injectable()
export class SunsetCheck {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
    @Inject(Database) private readonly db: Database,
  ) {}

  async run(now = new Date()): Promise<{ flagged: number }> {
    const today = kstToday(now)
    const candidates = await this.db.client.$queryRaw<{ versionId: string }[]>`
      SELECT DISTINCT v.id AS "versionId" FROM baseline_item bi
      JOIN artifact_version v ON v.id = bi.version_id
      JOIN artifact a ON a.id = v.artifact_id AND v.version_no = a.approved_version_no AND a.lifecycle = 'active'
      WHERE bi.level = 'sunset' AND bi.sunset_on < ${today}::date
        AND NOT EXISTS (
          SELECT 1 FROM baseline_sunset_notice n WHERE n.version_id = bi.version_id AND n.item_no = bi.item_no
        )`
    let flagged = 0
    for (const { versionId } of candidates) if (await this.notify(versionId, today)) flagged++
    return { flagged }
  }

  private notify(versionId: string, today: string): Promise<boolean> {
    return this.db.transaction(async () => {
      const version = await this.db.client.artifactVersion.findUniqueOrThrow({
        where: { id: versionId },
        select: {
          versionNo: true,
          body: true,
          artifact: { select: { id: true, code: true, ownerId: true } },
        },
      })
      const notified = new Set(
        (await this.db.client.baselineSunsetNotice.findMany({ where: { versionId } })).map((n) => n.itemNo),
      )
      const candidates = overdueItems(parseBody(version.body).items, today, notified)
      if (candidates.length === 0) return false
      // 알림 기록을 먼저 선점한다 — 겹친 실행은 이미 들어간 항목을 못 받아 같은 항목을 두 번 알리지 않는다
      const claimed = new Set(
        (
          await this.db.client.$queryRaw<{ item_no: number }[]>`
            INSERT INTO baseline_sunset_notice (version_id, item_no)
            SELECT ${versionId}::uuid, unnest(${candidates.map((i) => i.no)}::int[])
            ON CONFLICT DO NOTHING RETURNING item_no`
        ).map((r) => r.item_no),
      )
      const overdue = candidates.filter((i) => claimed.has(i.no))
      if (overdue.length === 0) return false
      const names = await this.technologies.resolve(overdue.map((i) => i.technologyId))
      const what = overdue
        .map((i) => `#${i.no} ${names.get(i.technologyId)?.name ?? ''}(${i.sunsetOn ?? ''})`)
        .join(', ')
      const { code } = version.artifact
      await this.kernel.flagNeedsReview(
        { code, versionNo: version.versionNo, versionId },
        `퇴출 기한 지남: ${what}`,
      )
      await this.inbox.assign({
        assigneeId: version.artifact.ownerId,
        kind: BASELINE_WORK.sunsetPassed,
        sourceArtifactId: version.artifact.id,
        reason: `퇴출 기한 지남: ${what}`,
        title: `${formatCitation(code, version.versionNo)} 항목 ${what}의 퇴출 기한이 지났습니다`,
        link: webLinks.artifact('BSL', code),
      })
      return true
    })
  }
}
