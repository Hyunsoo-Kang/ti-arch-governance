import { Inject, Injectable } from '@nestjs/common'
import { z } from 'zod'
import type { DivisionCode } from '../authz/subject.js'
import { invalidField } from '../errors/domain-error.js'
import { Database } from '../prisma/transaction.js'
import { checkScope, type DocumentScope } from './document-scope.js'

const clientInput = z.object({ kind: z.literal('clients'), ids: z.array(z.uuid()).min(1) })

/**
 * 화면이 보낸 범위를 저장할 범위로 바꾼다(053). 고객사 범위는 id만 오므로 고객사가 있는지 보고 그 부문을 채운다.
 * 사용 중지된 고객사도 받는다(이미 그 고객사 범위인 문서를 새 판으로 고칠 수 있게). 다른 범위는 checkScope 그대로
 */
@Injectable()
export class ScopeResolver {
  constructor(@Inject(Database) private readonly db: Database) {}

  async resolve(raw: unknown): Promise<DocumentScope> {
    const clients = clientInput.safeParse(raw)
    if (!clients.success) return checkScope(raw)
    const ids = [...new Set(clients.data.ids)]
    const rows = await this.db.client.client.findMany({
      where: { id: { in: ids } },
      select: { id: true, division: { select: { code: true } } },
    })
    if (rows.length !== ids.length) throw invalidField('scope', '없는 고객사가 들어 있습니다')
    return checkScope({
      kind: 'clients',
      ids,
      codes: [...new Set(rows.map((r) => r.division.code as DivisionCode))],
    })
  }

  async resolveOptional(raw: unknown): Promise<DocumentScope | undefined> {
    return raw === undefined ? undefined : this.resolve(raw)
  }
}
