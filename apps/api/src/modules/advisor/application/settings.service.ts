import { Inject, Injectable } from '@nestjs/common'
import { requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { AdvisorStore } from '../infrastructure/advisor.store.js'
import { JudgeGate } from './judge-gate.js'
import { ADVISOR_MODEL, type AdvisorModel } from './ports.js'

type Provider = 'anthropic' | 'google'

export interface SettingsInput {
  enabled?: boolean | undefined
  primaryProvider?: Provider | undefined
  primaryModel?: string | undefined
  fallbackProvider?: Provider | null | undefined
  fallbackModel?: string | null | undefined
  dailyLimit?: number | undefined
  chatDailyLimit?: number | undefined
  layoutEnabled?: boolean | undefined
  judgeClaims?: boolean | undefined
  judgeScope?: boolean | undefined
  judgeAdrCheck?: boolean | undefined
  judgeCompliance?: boolean | undefined
  divisions?: { code: string; externalTransfer: boolean }[] | undefined
}

const etagOf = (version: number) => `"ai${version}"`

/** 감사에 남길 값(키·etag 없음) */
const auditShape = (s: {
  enabled: boolean
  primaryProvider: string
  primaryModel: string
  fallbackProvider: string | null
  fallbackModel: string | null
  dailyLimit: number
  chatDailyLimit: number
  layoutEnabled: boolean
  judgeClaims: boolean
  judgeScope: boolean
  judgeAdrCheck: boolean
  judgeCompliance: boolean
  divisions: { code: string; externalTransfer: boolean }[]
}) => ({
  enabled: s.enabled,
  primaryProvider: s.primaryProvider,
  primaryModel: s.primaryModel,
  fallbackProvider: s.fallbackProvider,
  fallbackModel: s.fallbackModel,
  dailyLimit: s.dailyLimit,
  chatDailyLimit: s.chatDailyLimit,
  layoutEnabled: s.layoutEnabled,
  judgeClaims: s.judgeClaims,
  judgeScope: s.judgeScope,
  judgeAdrCheck: s.judgeAdrCheck,
  judgeCompliance: s.judgeCompliance,
  blockedDivisions: s.divisions.filter((d) => !d.externalTransfer).map((d) => d.code),
})

/** AI 운영 설정(US7, FR-023~FR-026). 제공자 키는 환경 변수만 보고 DB에는 두지 않는다 */
@Injectable()
export class SettingsService {
  constructor(
    @Inject(AdvisorStore) private readonly store: AdvisorStore,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
    @Inject(JudgeGate) private readonly judge: JudgeGate,
  ) {}

  /** 화면에 기능을 보일지(get-me) */
  async enabled(): Promise<boolean> {
    const settings = await this.store.settings()
    return settings.enabled && this.model.configured(settings.primaryProvider)
  }

  async view(actor: Subject) {
    requireAdmin(actor, 'ai.manage')
    return this.read()
  }

  async update(actor: Subject, ifMatch: string | undefined, input: SettingsInput) {
    requireAdmin(actor, 'ai.manage')
    if (!ifMatch)
      throw new DomainError('validation', 'If-Match 헤더가 필요합니다', {
        errors: [{ field: 'If-Match', message: '필요합니다' }],
      })
    return this.db.transaction(async () => {
      const before = await this.read()
      if (ifMatch !== before.etag) throw new DomainError('conflict', '다른 사용자가 먼저 변경함')
      const primary = input.primaryProvider ?? before.primaryProvider
      const fallback = input.fallbackProvider === undefined ? before.fallbackProvider : input.fallbackProvider
      for (const [field, provider] of [
        ['primaryProvider', primary],
        ['fallbackProvider', fallback],
      ] as const)
        if (provider && !this.model.configured(provider))
          throw new DomainError('validation', '키가 설정되지 않은 제공자', {
            errors: [{ field, message: '이 제공자의 키가 서버에 없습니다' }],
          })
      if (fallback && fallback === primary)
        throw new DomainError('validation', '대체 제공자는 기본과 달라야 합니다', {
          errors: [{ field: 'fallbackProvider', message: '기본 제공자와 다른 제공자를 고르세요' }],
        })
      const fallbackModel = input.fallbackModel === undefined ? before.fallbackModel : input.fallbackModel
      if (fallback && !fallbackModel?.trim())
        throw new DomainError('validation', '대체 모델이 필요합니다', {
          errors: [{ field: 'fallbackModel', message: '대체 모델 이름을 넣으세요' }],
        })
      await this.db.client.aiSettings.update({
        where: { id: 1 },
        data: {
          ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
          primaryProvider: primary,
          ...(input.primaryModel !== undefined ? { primaryModel: input.primaryModel.trim() } : {}),
          fallbackProvider: fallback,
          fallbackModel: fallback ? (fallbackModel?.trim() ?? null) : null,
          ...(input.dailyLimit !== undefined ? { dailyLimit: input.dailyLimit } : {}),
          ...(input.chatDailyLimit !== undefined ? { chatDailyLimit: input.chatDailyLimit } : {}),
          ...(input.layoutEnabled !== undefined ? { layoutEnabled: input.layoutEnabled } : {}),
          ...(input.judgeClaims !== undefined ? { judgeClaims: input.judgeClaims } : {}),
          ...(input.judgeScope !== undefined ? { judgeScope: input.judgeScope } : {}),
          ...(input.judgeAdrCheck !== undefined ? { judgeAdrCheck: input.judgeAdrCheck } : {}),
          ...(input.judgeCompliance !== undefined ? { judgeCompliance: input.judgeCompliance } : {}),
          version: { increment: 1 },
          updatedBy: actor.userId,
        },
      })
      for (const d of input.divisions ?? []) {
        const division = await this.db.client.division.findUnique({ where: { code: d.code } })
        if (!division) continue
        await this.db.client.aiDivisionPolicy.upsert({
          where: { divisionId: division.id },
          update: { externalTransfer: d.externalTransfer, updatedBy: actor.userId },
          create: { divisionId: division.id, externalTransfer: d.externalTransfer, updatedBy: actor.userId },
        })
      }
      const after = await this.read()
      await this.audit.record({
        action: 'advisor.settings_updated',
        targetType: 'ai_settings',
        targetId: '1',
        before: auditShape(before),
        after: auditShape(after),
      })
      return after
    })
  }

  private async read() {
    const settings = await this.store.settings()
    const divisions = await this.db.client.division.findMany({
      orderBy: { sortOrder: 'asc' },
      select: { code: true, name: true, aiPolicy: { select: { externalTransfer: true } } },
    })
    return {
      enabled: settings.enabled,
      primaryProvider: settings.primaryProvider,
      primaryModel: settings.primaryModel,
      fallbackProvider: settings.fallbackProvider,
      fallbackModel: settings.fallbackModel,
      dailyLimit: settings.dailyLimit,
      chatDailyLimit: settings.chatDailyLimit,
      layoutEnabled: settings.layoutEnabled,
      judgeClaims: settings.judgeClaims,
      judgeScope: settings.judgeScope,
      judgeAdrCheck: settings.judgeAdrCheck,
      judgeCompliance: settings.judgeCompliance,
      judgeAvailable: this.judge.available(),
      configuredProviders: (['anthropic', 'google'] as const).filter((p) => this.model.configured(p)),
      divisions: divisions.map((d) => ({
        code: d.code,
        name: d.name,
        externalTransfer: d.aiPolicy?.externalTransfer ?? true,
      })),
      etag: etagOf(settings.version),
    }
  }
}
