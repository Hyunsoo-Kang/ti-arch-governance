import { describe, expect, it, vi } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { AiSettingsStore } from './ai-settings.store.js'

function storeWith(count: number) {
  const updateMany = vi.fn(() => Promise.resolve({ count }))
  const db = { client: { aiSettings: { updateMany } } }
  return { store: new AiSettingsStore(db as never, {} as never), updateMany }
}

describe('AiSettingsStore.update', () => {
  it('읽은 version일 때만 바꾸고 version을 올린다', async () => {
    const { store, updateMany } = storeWith(1)
    await store.update({ dailyLimit: 5 }, 'u1', 3)
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 1, version: 3 },
      data: { dailyLimit: 5, version: { increment: 1 }, updatedBy: 'u1' },
    })
  })

  it('그 사이 다른 사람이 바꿔 version이 다르면 덮어쓰지 않고 conflict', async () => {
    const { store } = storeWith(0)
    const error = await store.update({ dailyLimit: 5 }, 'u1', 3).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(DomainError)
    expect((error as DomainError).code).toBe('conflict')
  })
})
