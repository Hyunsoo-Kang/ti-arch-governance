import type { Schemas } from '@tig/api-client'
import { JUDGE_FLAGS, type JudgeFlag, type Provider, type Settings } from './settings-options'

export type SettingsChange =
  | { kind: 'toggle'; field: 'enabled' | 'layoutEnabled' | JudgeFlag; before: boolean; after: boolean }
  | {
      kind: 'provider'
      field: 'primaryProvider' | 'fallbackProvider'
      before: Provider | null
      after: Provider | null
    }
  | { kind: 'model'; field: 'primaryModel' | 'fallbackModel'; before: string | null; after: string | null }
  | { kind: 'limit'; field: 'dailyLimit' | 'chatDailyLimit'; before: number; after: number }
  | { kind: 'transfer'; name: string; before: boolean; after: boolean }

/** 저장된 설정과 고친 설정의 차이(화면에 보이는 순서) */
export function diffSettings(saved: Settings, form: Settings): SettingsChange[] {
  const changes: SettingsChange[] = []
  const toggle = (field: 'enabled' | 'layoutEnabled' | JudgeFlag) => {
    if (form[field] !== saved[field])
      changes.push({ kind: 'toggle', field, before: saved[field], after: form[field] })
  }
  toggle('enabled')
  toggle('layoutEnabled')
  JUDGE_FLAGS.forEach(({ key }) => toggle(key))
  if (form.primaryProvider !== saved.primaryProvider)
    changes.push({
      kind: 'provider',
      field: 'primaryProvider',
      before: saved.primaryProvider,
      after: form.primaryProvider,
    })
  if (form.primaryModel !== saved.primaryModel)
    changes.push({
      kind: 'model',
      field: 'primaryModel',
      before: saved.primaryModel,
      after: form.primaryModel,
    })
  if ((form.fallbackProvider ?? null) !== (saved.fallbackProvider ?? null))
    changes.push({
      kind: 'provider',
      field: 'fallbackProvider',
      before: saved.fallbackProvider ?? null,
      after: form.fallbackProvider ?? null,
    })
  if ((form.fallbackModel ?? '') !== (saved.fallbackModel ?? ''))
    changes.push({
      kind: 'model',
      field: 'fallbackModel',
      before: saved.fallbackModel,
      after: form.fallbackModel,
    })
  for (const field of ['dailyLimit', 'chatDailyLimit'] as const) {
    if (form[field] !== saved[field])
      changes.push({ kind: 'limit', field, before: saved[field], after: form[field] })
  }
  for (const d of form.divisions) {
    const before = saved.divisions.find((x) => x.code === d.code)?.externalTransfer
    if (d.externalTransfer !== before)
      changes.push({ kind: 'transfer', name: d.name, before: Boolean(before), after: d.externalTransfer })
  }
  return changes
}

export function toSettingsBody(form: Settings): Schemas['UpdateAiSettingsDto'] {
  return {
    enabled: form.enabled,
    primaryProvider: form.primaryProvider,
    primaryModel: form.primaryModel,
    fallbackProvider: form.fallbackProvider ?? null,
    fallbackModel: form.fallbackProvider ? form.fallbackModel : null,
    dailyLimit: form.dailyLimit,
    chatDailyLimit: form.chatDailyLimit,
    layoutEnabled: form.layoutEnabled,
    judgeClaims: form.judgeClaims,
    judgeScope: form.judgeScope,
    judgeAdrCheck: form.judgeAdrCheck,
    judgeCompliance: form.judgeCompliance,
    divisions: form.divisions.map((d) => ({ code: d.code, externalTransfer: d.externalTransfer })),
  }
}
