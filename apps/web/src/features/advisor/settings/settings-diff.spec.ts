import { describe, expect, it } from 'vitest'
import { diffSettings, toSettingsBody } from './settings-diff'
import type { Settings } from './settings-options'

const saved: Settings = {
  enabled: true,
  primaryProvider: 'anthropic',
  primaryModel: 'model-a',
  fallbackProvider: null,
  fallbackModel: null,
  dailyLimit: 20,
  chatDailyLimit: 50,
  layoutEnabled: true,
  judgeClaims: false,
  judgeScope: false,
  judgeAdrCheck: false,
  judgeCompliance: false,
  judgeAvailable: true,
  configuredProviders: ['anthropic'],
  divisions: [
    { code: 'FIN', name: '금융', externalTransfer: true },
    { code: 'AIR', name: '항공', externalTransfer: false },
  ],
  etag: 'W/"1"',
}

describe('diffSettings', () => {
  it('reports nothing for an untouched form', () => {
    expect(diffSettings(saved, saved)).toEqual([])
  })

  it('lists changes in screen order', () => {
    const form: Settings = {
      ...saved,
      judgeScope: true,
      fallbackProvider: 'google',
      dailyLimit: 30,
      divisions: [
        { code: 'FIN', name: '금융', externalTransfer: true },
        { code: 'AIR', name: '항공', externalTransfer: true },
      ],
    }
    expect(diffSettings(saved, form)).toEqual([
      { kind: 'toggle', field: 'judgeScope', before: false, after: true },
      { kind: 'provider', field: 'fallbackProvider', before: null, after: 'google' },
      { kind: 'limit', field: 'dailyLimit', before: 20, after: 30 },
      { kind: 'transfer', name: '항공', before: false, after: true },
    ])
  })

  it('treats an empty fallback model the same as none', () => {
    expect(diffSettings(saved, { ...saved, fallbackModel: '' })).toEqual([])
  })
})

describe('toSettingsBody', () => {
  it('drops the fallback model when there is no fallback provider', () => {
    const body = toSettingsBody({ ...saved, fallbackModel: 'stale' })
    expect(body.fallbackProvider).toBeNull()
    expect(body.fallbackModel).toBeNull()
    expect(body.divisions).toEqual([
      { code: 'FIN', externalTransfer: true },
      { code: 'AIR', externalTransfer: false },
    ])
  })
})
