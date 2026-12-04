import { webLinks } from '@tig/rules'
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common'
import { EventBus } from '../../../shared/events/in-process-dispatcher.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { InboxService } from '../../inbox/index.js'
import { GATE_REPOSITORY, type GateRepository } from './gate.repository.js'

export const REV_TEMPLATE_GROUND_CHANGED = 'rev_template_ground_changed'

/**
 * 템플릿 근거 변경(FR-036, research R10). 체크리스트 항목 근거는 커널 참조가 아니므로, 근거 산출물이 개정 승인·폐기되면
 * 현재 템플릿에 그 인용이 있는 게이트마다 플랫폼 관리자에게 할 일을 만든다.
 */
@Injectable()
export class TemplateGroundsListener implements OnModuleInit {
  constructor(
    @Inject(EventBus) private readonly events: EventBus,
    @Inject(GATE_REPOSITORY) private readonly gates: GateRepository,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(Database) private readonly db: Database,
  ) {}

  onModuleInit(): void {
    this.events.on('artifact.version_approved', async ({ code, previousVersionNo }) => {
      if (previousVersionNo !== null) await this.flag(code)
    })
    this.events.on('artifact.deprecated', async ({ code }) => this.flag(code))
  }

  private async flag(code: string): Promise<void> {
    const checklists = await this.gates.latestChecklists()
    const affected = checklists.filter((c) => c.items.some((i) => i.grounds.some((g) => g.code === code)))
    if (affected.length === 0) return
    const gates = new Map((await this.gates.gates()).map((g) => [g.id, g]))
    const admins = await this.db.client.roleAssignment.findMany({
      where: { role: 'admin', revokedAt: null, user: { status: 'active' } },
      select: { userId: true },
    })
    for (const checklist of affected) {
      const gate = gates.get(checklist.gateId)
      for (const { userId } of admins)
        await this.inbox.assign({
          assigneeId: userId,
          kind: REV_TEMPLATE_GROUND_CHANGED,
          reason: '체크리스트 템플릿 근거 변경',
          title: `${gate?.name ?? ''} 게이트 체크리스트의 근거 ${code}이(가) 바뀌었습니다`,
          link: webLinks.reviewGate(checklist.gateId),
        })
    }
  }
}
