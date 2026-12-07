import { describe, expect, it, vi } from 'vitest'
import { SampleWriter } from './sample-writer.js'

const settings = (patch: Record<string, unknown> = {}) => ({
  read: () =>
    Promise.resolve({
      enabled: true,
      primaryProvider: 'anthropic',
      primaryModel: 'm',
      fallbackProvider: null,
      fallbackModel: null,
      ...patch,
    }),
})

function writer(opts: { configured?: boolean; enabled?: boolean; generatedAt?: Date | null } = {}) {
  const store = {
    read: vi.fn(() =>
      Promise.resolve({ samples: {}, generatedAt: opts.generatedAt === undefined ? null : opts.generatedAt }),
    ),
    save: vi.fn(() => Promise.resolve()),
    material: vi.fn((blocked: (c: string[]) => boolean) =>
      Promise.resolve({
        divisions: blocked(['AIR']) ? [] : ['항공'],
        technologies: [],
        projects: [],
        systems: [],
      }),
    ),
  }
  const model = {
    configured: () => opts.configured ?? true,
    run: vi.fn(() =>
      Promise.resolve({
        submitted: { chatGeneral: ['  PostgreSQL 15 써도 돼? ', 'ㅇ'], chatPlaceholder: [42] },
        provider: 'anthropic',
        model: 'm',
        fallbackUsed: false,
        limitReached: false,
      }),
    ),
  }
  const tasks: (() => Promise<void>)[] = []
  const background = { run: (_: string, task: () => Promise<void>) => void tasks.push(task) }
  const transfer = { load: () => Promise.resolve({ blocked: (c: readonly string[]) => c.includes('AIR') }) }
  const w = new SampleWriter(
    store as never,
    settings({ enabled: opts.enabled ?? true }) as never,
    model as never,
    transfer as never,
    background,
  )
  return { w, store, model, tasks }
}

describe('SampleWriter (047 예시 문장)', () => {
  it('한 번 호출해 다듬은 묶음을 저장한다 — 막힌 부문 이름은 재료에서 빠진다', async () => {
    const { w, store, model } = writer()
    const out = await w.refresh(new Date('2026-12-07T00:00:00Z'))
    expect(model.run).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(model.run.mock.calls)).not.toContain('항공')
    expect(out).toMatchObject({ generated: true, counts: { chatGeneral: 1, chatPlaceholder: 0 } })
    expect((store.save.mock.calls as unknown[][])[0]?.[0]).toMatchObject({
      chatGeneral: ['PostgreSQL 15 써도 돼?'],
    })
  })

  it('AI가 꺼졌거나 키가 없으면 부르지 않는다', async () => {
    expect(await writer({ enabled: false }).w.refresh()).toEqual({ generated: false, reason: 'ai-disabled' })
    const noKey = writer({ configured: false })
    expect(await noKey.w.refresh()).toEqual({ generated: false, reason: 'ai-unavailable' })
    expect(noKey.model.run).not.toHaveBeenCalled()
  })

  it('비었거나 하루가 지났으면 뒤에서 한 번만 만들고, 새것이면 그대로 돌려준다', async () => {
    const now = new Date('2026-12-07T12:00:00Z')
    const stale = writer({ generatedAt: new Date('2026-12-05T00:00:00Z') })
    await stale.w.current(now)
    await stale.w.current(now)
    expect(stale.tasks).toHaveLength(1)
    const fresh = writer({ generatedAt: new Date('2026-12-07T06:00:00Z') })
    await fresh.w.current(now)
    expect(fresh.tasks).toHaveLength(0)
  })
})
