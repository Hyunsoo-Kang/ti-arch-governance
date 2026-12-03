import type { ArgumentsHost } from '@nestjs/common'
import { describe, expect, it, vi } from 'vitest'
import { Prisma } from '../../generated/prisma/client.js'
import { ProblemFilter } from './problem.filter.js'

function respond(exception: unknown): { status: number; body: { status: number } } {
  const sent: { status: number; body: { status: number } } = { status: 0, body: { status: 0 } }
  const response = {
    setHeader: vi.fn(),
    status(code: number) {
      sent.status = code
      return this
    },
    type() {
      return this
    },
    send(body: { status: number }) {
      sent.body = body
      return this
    },
  }
  const host = { switchToHttp: () => ({ getResponse: () => response }) } as unknown as ArgumentsHost
  new ProblemFilter().catch(exception, host)
  return sent
}

describe('ProblemFilter', () => {
  it('유일 제약 위반(P2002)은 409 충돌로 응답한다', () => {
    const error = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: 'test',
    })
    expect(respond(error).status).toBe(409)
  })

  it('알 수 없는 오류는 500', () => {
    expect(respond(new Error('boom')).status).toBe(500)
  })
})
