import { describe, expect, it } from 'vitest'
import type { Subject } from '../../../shared/authz/index.js'
import type { InboxRepository } from './inbox.repository.js'
import { InboxService } from './inbox.service.js'

const actor: Subject = { userId: 'u1', active: true, assignments: [] }

function serviceWith(calls: { recipientId: string; ids: readonly string[] | null }[]) {
  const repo: InboxRepository = {
    addWorkItem: () => Promise.resolve({ id: 'w' }),
    completeWorkItems: () => Promise.resolve(0),
    addNotification: () => Promise.resolve({ id: 'n' }),
    markNotificationsRead: (recipientId, ids) => {
      calls.push({ recipientId, ids })
      return Promise.resolve()
    },
  }
  return new InboxService(repo)
}

describe('InboxService.markRead', () => {
  it('ids도 all도 없으면 검증 오류이고 아무것도 쓰지 않는다', async () => {
    const calls: { recipientId: string; ids: readonly string[] | null }[] = []
    const service = serviceWith(calls)
    await expect(service.markRead(actor, {})).rejects.toMatchObject({ code: 'validation' })
    await expect(service.markRead(actor, { ids: [] })).rejects.toMatchObject({ code: 'validation' })
    expect(calls).toEqual([])
  })

  it('all이면 내 알림 전부, ids면 그 알림만 읽음 처리한다', async () => {
    const calls: { recipientId: string; ids: readonly string[] | null }[] = []
    const service = serviceWith(calls)
    await service.markRead(actor, { all: true, ids: ['x'] })
    await service.markRead(actor, { ids: ['a', 'b'] })
    expect(calls).toEqual([
      { recipientId: 'u1', ids: null },
      { recipientId: 'u1', ids: ['a', 'b'] },
    ])
  })
})
