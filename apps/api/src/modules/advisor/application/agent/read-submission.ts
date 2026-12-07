import type { Logger } from '@nestjs/common'
import type { z } from 'zod'
import { parseLenient } from '../../domain/lenient-parse.js'
import { ModelFailure } from '../ports.js'

/**
 * 제출 도구 입력을 읽는다. 작은 형식 위반은 고쳐 살리고(고친 자리를 남긴다),
 * 살릴 수 없으면 어디가 깨졌는지 남기고 invalid_output으로 멈춘다. 모델이 쓴 내용은 로그에 남기지 않는다.
 */
export function readSubmission<T>(
  schema: z.ZodType<T>,
  submitted: unknown,
  ctx: { logger: Logger; requestId: string; what: string; fallbackUsed: boolean },
): T {
  const out = parseLenient(schema, submitted)
  const fixes = out.repairs.map((r) => `${r.path}:${r.fix}`).join(', ')
  if (out.ok) {
    if (fixes) ctx.logger.warn(`${ctx.requestId} ${ctx.what} 제출을 고쳐 읽음 — ${fixes}`)
    return out.data
  }
  const issues = out.issues.map((i) => `${i.path}:${i.code}`).join(', ')
  ctx.logger.error(
    `${ctx.requestId} ${ctx.what} 제출을 읽지 못함 — ${issues}${fixes ? ` (고친 것 ${fixes})` : ''}`,
  )
  throw new ModelFailure('invalid_output', `${ctx.what} 형식이 맞지 않음`, ctx.fallbackUsed)
}
