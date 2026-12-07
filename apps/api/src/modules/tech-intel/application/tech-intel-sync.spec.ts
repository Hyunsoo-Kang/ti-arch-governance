import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import type { Database } from '../../../shared/prisma/transaction.js'
import { findingKey } from '../domain/digest.js'
import type { BaselineFinding, BaselineViolationSource } from './baseline-violations.port.js'
import type { IntelSources } from './sources.js'
import { TechIntelSync } from './tech-intel-sync.js'

const finding = (systemId: string): BaselineFinding => ({
  kind: 'baseline',
  technologyId: '00000000-0000-0000-0000-000000000001',
  technology: 'Oracle',
  version: '11g',
  level: 'prohibited',
  citation: 'BSL-TA-0001@v1 #4',
  versionLabel: '12 이하',
  sunsetOn: null,
  systemId,
  system: `시스템 ${systemId}`,
})

/** 기준선 위반 두 건 중 already 는 이미 알린 것. 대상 기술은 없어 외부 소스는 부르지 않는다 */
function setup(webhook: string | undefined, already: readonly BaselineFinding[] = []) {
  const notices = new Set(already.map((f) => `${f.technologyId}|${f.kind}|${findingKey(f)}`))
  const deleted: string[][] = []
  const transaction = vi.fn()
  const client = {
    $queryRaw: (strings: TemplateStringsArray, ...values: unknown[]) => {
      if (!strings.join('').includes('INSERT INTO technology_intel_notice')) return Promise.resolve([])
      const [ids, kinds, keys] = values as [string[], string[], string[]]
      const rows = ids.flatMap((id, i) => {
        const key = `${id}|${kinds[i]}|${keys[i]}`
        if (notices.has(key)) return []
        notices.add(key)
        return [{ technology_id: id, kind: kinds[i], key: keys[i] }]
      })
      return Promise.resolve(rows)
    },
    $executeRaw: (_strings: TemplateStringsArray, ...values: unknown[]) => {
      const [ids, kinds, keys] = values as [string[], string[], string[]]
      const removed = ids.map((id, i) => `${id}|${kinds[i]}|${keys[i]}`)
      for (const key of removed) notices.delete(key)
      deleted.push(removed)
      return Promise.resolve(removed.length)
    },
  }
  const db = { client, transaction } as unknown as Database
  const config = {
    TECH_INTEL_WEBHOOK_URL: webhook,
    ALLOWED_ORIGINS: ['https://ti.example'],
  } as unknown as AppConfig
  const violations: BaselineViolationSource = {
    findings: () => Promise.resolve([finding('s1'), finding('s2')]),
  }
  const sync = new TechIntelSync(db, {} as IntelSources, config, violations)
  return { sync, notices, deleted, transaction }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('기술 동향 알림', () => {
  it('새 소식만 선점해 트랜잭션 밖에서 한 장으로 보낸다', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, status: 200 })
    vi.stubGlobal('fetch', fetch)
    const { sync, notices, transaction } = setup('https://chat.example/hook', [finding('s1')])

    const result = await sync.run(new Date('2026-12-07T22:00:00Z'))

    expect(result).toMatchObject({ findings: 2, violations: 2, notified: 1, failed: 0 })
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(transaction).not.toHaveBeenCalled()
    expect(notices.size).toBe(2)
  })

  it('보내기가 실패하면 이번에 선점한 기록만 지워 다음 실행에 다시 보낸다', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }))
    const { sync, notices, deleted } = setup('https://chat.example/hook', [finding('s1')])

    await expect(sync.run()).rejects.toThrow('웹훅 503')

    expect(deleted).toEqual([[`${finding('s2').technologyId}|baseline|${findingKey(finding('s2'))}`]])
    expect([...notices]).toEqual([`${finding('s1').technologyId}|baseline|${findingKey(finding('s1'))}`])
  })

  it('웹훅이 없으면 보내지도 기록하지도 않는다', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    const { sync, notices } = setup(undefined)

    expect((await sync.run()).notified).toBe(0)
    expect(fetch).not.toHaveBeenCalled()
    expect(notices.size).toBe(0)
  })
})
