import { Inject, Injectable } from '@nestjs/common'
import { requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { PROVIDERS, type Provider } from '../domain/provider.js'
import { AiSettingsStore, type Settings } from '../infrastructure/ai-settings.store.js'
import { JUDGE_FLAG_NAMES, type JudgeFeatureFlag } from './judge-features.js'
import { JudgeGate } from './judge-gate.js'
import { ADVISOR_MODEL, type AdvisorModel } from './ports.js'

type JudgeFlags = Partial<Record<JudgeFeatureFlag, boolean | undefined>>

export interface SettingsInput extends JudgeFlags {
  enabled?: boolean | undefined
  primaryProvider?: Provider | undefined
  primaryModel?: string | undefined
  fallbackProvider?: Provider | null | undefined
  fallbackModel?: string | null | undefined
  dailyLimit?: number | undefined
  chatDailyLimit?: number | undefined
  layoutEnabled?: boolean | undefined
  divisions?: { code: string; externalTransfer: boolean }[] | undefined
}

type SettingsView = Awaited<ReturnType<SettingsService['read']>>

const etagOf = (version: number) => `"ai${version}"`

const auditShape = ({
  divisions,
  judgeAvailable: _available,
  configuredProviders: _providers,
  etag: _etag,
  ...settings
}: SettingsView) => ({
  ...settings,
  blockedDivisions: divisions.filter((d) => !d.externalTransfer).map((d) => d.code),
})

const validation = (field: string, title: string, message: string) =>
  new DomainError('validation', title, { errors: [{ field, message }] })

function definedOnly<T extends object>(values: T): Partial<T> {
  return Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined)) as Partial<T>
}

/** AI 운영 설정(US7, FR-023~FR-026). 제공자 키는 환경 변수만 보고 DB에는 두지 않는다 */
@Injectable()
export class SettingsService {
  constructor(
    @Inject(AiSettingsStore) private readonly store: AiSettingsStore,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
    @Inject(JudgeGate) private readonly judge: JudgeGate,
  ) {}

  /** 화면에 기능을 보일지(get-me) */
  async enabled(): Promise<boolean> {
    const settings = await this.store.read()
    return settings.enabled && this.model.configured(settings.primaryProvider)
  }

  async view(actor: Subject) {
    requireAdmin(actor, 'ai.manage')
    return this.read()
  }

  async update(actor: Subject, ifMatch: string | undefined, input: SettingsInput) {
    requireAdmin(actor, 'ai.manage')
    if (!ifMatch) throw validation('If-Match', 'If-Match 헤더가 필요합니다', '필요합니다')
    return this.db.transaction(async () => {
      const current = await this.store.read()
      const before = await this.viewOf(current)
      if (ifMatch !== before.etag) throw new DomainError('conflict', '다른 사용자가 먼저 변경함')
      const models = this.checkedModels(before, input)
      await this.store.update(
        {
          ...definedOnly({
            enabled: input.enabled,
            primaryModel: input.primaryModel?.trim(),
            dailyLimit: input.dailyLimit,
            chatDailyLimit: input.chatDailyLimit,
            layoutEnabled: input.layoutEnabled,
          }),
          ...definedOnly(Object.fromEntries(JUDGE_FLAG_NAMES.map((flag) => [flag, input[flag]]))),
          ...models,
        },
        actor.userId,
        current.version,
      )
      for (const d of input.divisions ?? [])
        await this.store.setDivisionPolicy(d.code, d.externalTransfer, actor.userId)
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

  private checkedModels(
    before: Pick<Settings, 'primaryProvider' | 'fallbackProvider' | 'fallbackModel'>,
    input: SettingsInput,
  ) {
    const primary = input.primaryProvider ?? before.primaryProvider
    const fallback = input.fallbackProvider === undefined ? before.fallbackProvider : input.fallbackProvider
    for (const [field, provider] of [
      ['primaryProvider', primary],
      ['fallbackProvider', fallback],
    ] as const)
      if (provider && !this.model.configured(provider))
        throw validation(field, '키가 설정되지 않은 제공자', '이 제공자의 키가 서버에 없습니다')
    if (fallback && fallback === primary)
      throw validation(
        'fallbackProvider',
        '대체 제공자는 기본과 달라야 합니다',
        '기본 제공자와 다른 제공자를 고르세요',
      )
    const fallbackModel = input.fallbackModel === undefined ? before.fallbackModel : input.fallbackModel
    if (fallback && !fallbackModel?.trim())
      throw validation('fallbackModel', '대체 모델이 필요합니다', '대체 모델 이름을 넣으세요')
    return {
      primaryProvider: primary,
      fallbackProvider: fallback,
      fallbackModel: fallback ? (fallbackModel?.trim() ?? null) : null,
    }
  }

  private async read() {
    return this.viewOf(await this.store.read())
  }

  private async viewOf(settings: Settings) {
    const divisions = await this.store.divisionPolicies()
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
      configuredProviders: PROVIDERS.filter((p) => this.model.configured(p)),
      divisions,
      etag: etagOf(settings.version),
    }
  }
}
