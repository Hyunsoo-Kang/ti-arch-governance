import type { LoggerService } from '@nestjs/common'
import { type DestinationStream, pino, type Logger } from 'pino'
import { requestContext } from '../request-context/request-context.js'

export const REDACT_PATHS = [
  'req.headers.cookie',
  'req.headers.authorization',
  'req.headers["x-internal-proxy-secret"]',
  'res.headers["set-cookie"]',
  '*.email',
  '*.code',
  '*.token',
  '*.tokenHash',
  '*.codeHmac',
  '*.challenge',
  '*.phone',
  '*.to',
]

export function createRootLogger(
  level = process.env['LOG_LEVEL'] ?? 'info',
  destination?: DestinationStream,
): Logger {
  const options = {
    level,
    redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
    mixin: () => {
      const ctx = requestContext.get()
      return ctx ? { traceId: ctx.traceId } : {}
    },
  }
  return pino(options, destination ?? splitByLevel(process.stdout, process.stderr))
}

/**
 * error·fatal은 stderr로, 나머지는 stdout으로. Vercel 등 로그 수집기는 줄의 JSON level이 아니라 스트림으로
 * 수준을 정한다 — stdout에만 쓰면 DB 오류로 난 500도 info로 보인다.
 */
export function splitByLevel(out: DestinationStream, err: DestinationStream): DestinationStream {
  return pino.multistream(
    [
      { level: 'trace', stream: out },
      { level: 'error', stream: err },
    ],
    { dedupe: true },
  )
}

export class PinoNestLogger implements LoggerService {
  constructor(private readonly logger: Logger) {}

  log(message: unknown, context?: string): void {
    this.write('info', message, context)
  }
  error(message: unknown, _trace?: string, context?: string): void {
    this.write('error', message, context)
  }
  warn(message: unknown, context?: string): void {
    this.write('warn', message, context)
  }
  debug(message: unknown, context?: string): void {
    this.write('debug', message, context)
  }
  verbose(message: unknown, context?: string): void {
    this.write('trace', message, context)
  }

  private write(
    level: 'info' | 'error' | 'warn' | 'debug' | 'trace',
    message: unknown,
    context?: string,
  ): void {
    if (typeof message === 'object' && message !== null) {
      this.logger[level]({ context, ...message })
    } else {
      this.logger[level]({ context }, String(message))
    }
  }
}
