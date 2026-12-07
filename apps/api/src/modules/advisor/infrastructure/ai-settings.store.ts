import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { DivisionDirectory } from '../../users/index.js'
import type { Provider } from '../domain/provider.js'

const SETTINGS_ROW = 1

export interface Settings {
  enabled: boolean
  primaryProvider: Provider
  primaryModel: string
  fallbackProvider: Provider | null
  fallbackModel: string | null
  dailyLimit: number
  chatDailyLimit: number
  layoutEnabled: boolean
  judgeClaims: boolean
  judgeScope: boolean
  judgeAdrCheck: boolean
  judgeCompliance: boolean
  version: number
}

export interface DivisionPolicyRow {
  code: string
  name: string
  externalTransfer: boolean
}

@Injectable()
export class AiSettingsStore {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(DivisionDirectory) private readonly divisions: DivisionDirectory,
  ) {}

  async read(): Promise<Settings> {
    const row = await this.db.client.aiSettings.upsert({
      where: { id: SETTINGS_ROW },
      update: {},
      create: { id: SETTINGS_ROW },
    })
    return {
      enabled: row.enabled,
      primaryProvider: row.primaryProvider,
      primaryModel: row.primaryModel,
      fallbackProvider: row.fallbackProvider,
      fallbackModel: row.fallbackModel,
      dailyLimit: row.dailyLimit,
      chatDailyLimit: row.chatDailyLimit,
      layoutEnabled: row.layoutEnabled,
      judgeClaims: row.judgeClaims,
      judgeScope: row.judgeScope,
      judgeAdrCheck: row.judgeAdrCheck,
      judgeCompliance: row.judgeCompliance,
      version: row.version,
    }
  }

  /** 읽은 뒤 다른 사람이 먼저 바꿨으면(version 불일치) 409 */
  async update(
    data: Omit<Prisma.AiSettingsUpdateManyMutationInput, 'version'>,
    actorId: string,
    expectedVersion: number,
  ): Promise<void> {
    const updated = await this.db.client.aiSettings.updateMany({
      where: { id: SETTINGS_ROW, version: expectedVersion },
      data: { ...data, version: { increment: 1 }, updatedBy: actorId },
    })
    if (updated.count === 0) throw new DomainError('conflict', '다른 사용자가 먼저 변경함')
  }

  /** 정책 행이 없는 부문은 외부 전송 허용 */
  async divisionPolicies(): Promise<DivisionPolicyRow[]> {
    const [divisions, policies] = await Promise.all([
      this.divisions.list(),
      this.db.client.aiDivisionPolicy.findMany({ select: { divisionId: true, externalTransfer: true } }),
    ])
    const transfer = new Map(policies.map((p) => [p.divisionId, p.externalTransfer]))
    return divisions.map((d) => ({
      code: d.code,
      name: d.name,
      externalTransfer: transfer.get(d.id) ?? true,
    }))
  }

  async setDivisionPolicy(code: string, externalTransfer: boolean, actorId: string): Promise<void> {
    const divisionId = await this.divisions.idOf(code)
    if (!divisionId) return
    await this.db.client.aiDivisionPolicy.upsert({
      where: { divisionId },
      update: { externalTransfer, updatedBy: actorId },
      create: { divisionId, externalTransfer, updatedBy: actorId },
    })
  }
}
