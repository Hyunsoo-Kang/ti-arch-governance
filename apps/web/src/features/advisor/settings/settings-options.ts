import type { Schemas } from '@tig/api-client'
import { CircleCheck, Compass, ListChecks, type LucideIcon, Quote } from 'lucide-react'

export type Settings = Schemas['AiSettingsDto']
export type Provider = Settings['primaryProvider']
export type JudgeFlag = 'judgeClaims' | 'judgeScope' | 'judgeAdrCheck' | 'judgeCompliance'

export const PROVIDERS: readonly Provider[] = ['anthropic', 'google']
export const PROVIDER_MARK: Record<Provider, string> = { anthropic: 'C', google: 'G' }
export const NO_FALLBACK = '__none__'

export const JUDGE_FLAGS: readonly { key: JudgeFlag; icon: LucideIcon }[] = [
  { key: 'judgeClaims', icon: Quote },
  { key: 'judgeScope', icon: Compass },
  { key: 'judgeAdrCheck', icon: ListChecks },
  { key: 'judgeCompliance', icon: CircleCheck },
]
