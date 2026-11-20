import { Writable } from 'node:stream'
import { pino } from 'pino'
import { describe, expect, it } from 'vitest'
import { REDACT_PATHS } from './logger.js'

describe('로그 마스킹', () => {
  it('이메일·코드·토큰·쿠키를 남기지 않는다', () => {
    const lines: string[] = []
    const sink = new Writable({
      write(chunk: Buffer, _enc, done) {
        lines.push(chunk.toString())
        done()
      },
    })
    const logger = pino({ redact: { paths: REDACT_PATHS, censor: '[REDACTED]' } }, sink)
    logger.info({
      input: { email: 'kim@example.com', code: '123456', token: 'abc' },
      req: { headers: { cookie: 'tig_session=secret' } },
    })
    const output = lines.join('')
    expect(output).not.toContain('kim@example.com')
    expect(output).not.toContain('123456')
    expect(output).not.toContain('tig_session=secret')
  })
})
