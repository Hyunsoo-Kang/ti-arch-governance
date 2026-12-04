import { webLinks } from '@tig/rules'
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common'
import { EventBus } from '../../../shared/events/in-process-dispatcher.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { InboxService } from '../../inbox/index.js'
import { TemplateRepository } from '../infrastructure/prisma-template.repository.js'
import { CMP_TEMPLATE_GROUND_CHANGED } from './kinds.js'

/**
 * 평가표 근거 변경(FR-048, research C6). 평가표 항목 근거는 커널 참조가 아니므로, 근거 원칙·기준선이 개정 승인·폐기되면
 * 현재 평가표 버전에 그 인용이 있는 평가표마다 플랫폼 관리자에게 할 일을 만든다. 평가 자체의 재검토 필요는 커널 참조 전파가 맡는다.
 */
@Injectable()
export class TemplateGroundsListener implements OnModuleInit {
  constructor(
    @Inject(EventBus) private readonly events: EventBus,
    @Inject(TemplateRepository) private readonly templates: TemplateRepository,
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
    if (!code.startsWith('PRN-') && !code.startsWith('BSL-')) return
    const affected = (await this.templates.latestVersions()).filter((v) =>
      v.items.some((i) => i.grounds.some((g) => g.code === code)),
    )
    if (affected.length === 0) return
    const admins = await this.db.client.roleAssignment.findMany({
      where: { role: 'admin', revokedAt: null, user: { status: 'active' } },
      select: { userId: true },
    })
    for (const version of affected)
      for (const { userId } of admins)
        await this.inbox.assign({
          assigneeId: userId,
          kind: CMP_TEMPLATE_GROUND_CHANGED,
          reason: '평가표 근거 변경',
          title: `평가표 "${version.name}"의 근거 ${code}이(가) 바뀌었습니다`,
          link: webLinks.complianceTemplate(version.templateId),
        })
  }
}
