import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, Logger } from '@nestjs/common'
import type { Response } from 'express'
import { Prisma } from '../../generated/prisma/client.js'
import { DomainError, type ErrorCode } from '../errors/domain-error.js'
import { requestContext } from '../request-context/request-context.js'
import { type Problem, toProblem } from './problem.js'

const httpStatusCodes: Record<number, ErrorCode> = {
  400: 'validation',
  401: 'unauthenticated',
  403: 'forbidden',
  404: 'not-found',
  409: 'conflict',
  429: 'rate-limited',
}

@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemFilter.name)

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>()
    const traceId = requestContext.get()?.traceId ?? 'unknown'
    const problem = this.toProblem(exception, traceId)
    if (exception instanceof DomainError && exception.details.retryAfterSeconds !== undefined) {
      response.setHeader('Retry-After', String(exception.details.retryAfterSeconds))
    }
    response.status(problem.status).type('application/problem+json').send(problem)
  }

  private toProblem(exception: unknown, traceId: string): Problem {
    if (exception instanceof DomainError) {
      return toProblem(exception.code, traceId, {
        ...(exception.details.errors ? { errors: exception.details.errors } : {}),
        ...(exception.details.data ? { data: exception.details.data } : {}),
      })
    }
    // 확인 후 삽입 사이의 경합으로 유일 제약에 걸리면 재시도할 오류(500)가 아니라 충돌(409)이다
    if (exception instanceof Prisma.PrismaClientKnownRequestError && exception.code === 'P2002')
      return toProblem('conflict', traceId)
    if (exception instanceof HttpException) {
      const code = httpStatusCodes[exception.getStatus()]
      if (code) return toProblem(code, traceId)
    }
    this.logger.error({ err: exception, traceId }, '처리되지 않은 오류')
    return toProblem('internal', traceId)
  }
}
