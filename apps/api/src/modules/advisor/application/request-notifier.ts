import { webLinks } from '@tig/rules'
import { Inject, Injectable } from '@nestjs/common'
import { InboxService } from '../../inbox/index.js'
import { displayId } from '../domain/request.js'

/** 앱 안 알림(FR-027): 권고 완료·범위 확인 필요 */
@Injectable()
export class RequestNotifier {
  constructor(@Inject(InboxService) private readonly inbox: InboxService) {}

  async completed(requestId: string, recipientId: string, ok: boolean): Promise<void> {
    await this.inbox.notify({
      recipientId,
      kind: 'advisor.completed',
      title: ok
        ? `AI 권고 ${displayId(requestId)}가 준비됐습니다`
        : `AI 권고 ${displayId(requestId)}를 만들지 못했습니다`,
      link: webLinks.advisor(requestId),
    })
  }

  async scopeNeeded(requestId: string, recipientId: string): Promise<void> {
    await this.inbox.notify({
      recipientId,
      kind: 'advisor.scope_needed',
      title: `AI 권고 ${displayId(requestId)}: 부문·프로젝트를 확인해 주세요`,
      link: webLinks.advisor(requestId),
    })
  }
}
