import { Writable } from 'node:stream'
import { pino } from 'pino'
import { describe, expect, it } from 'vitest'
import { createRootLogger, REDACT_PATHS, splitByLevel } from './logger.js'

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

describe('splitByLevel', () => {
  it('error·fatal은 err 스트림에만, 나머지는 out 스트림에만 쓴다', () => {
    const out: string[] = []
    const err: string[] = []
    const sink = (lines: string[]) => ({ write: (line: string) => void lines.push(line) })
    const logger = createRootLogger('trace', splitByLevel(sink(out), sink(err)))
    logger.debug('d')
    logger.info('i')
    logger.warn('w')
    logger.error('e')
    logger.fatal('f')
    const levels = (lines: string[]) => lines.map((l) => (JSON.parse(l) as { level: number }).level)
    expect(levels(out)).toEqual([20, 30, 40])
    expect(levels(err)).toEqual([50, 60])
  })
})
