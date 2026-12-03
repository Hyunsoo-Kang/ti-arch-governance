import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, Logger } from '@nestjs/common'
import type { Response } from 'express'
import { DomainError, type ErrorCode } from '../errors/domain-error.js'
import { requestContext } from '../request-context/request-context.js'
import { type Problem, toProblem } from './problem.js'

const httpStatusCodes: Record<number, ErrorCode> = {
  400: 'validation',
  401: 'unauthenticated',
  403: 'forbidden',
  404: 'not-found',
  409: 'conflict',
  413: 'validation',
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
    if (exception instanceof HttpException) {
      const code = httpStatusCodes[exception.getStatus()]
      if (code) return toProblem(code, traceId)
    }
    this.logger.error({ err: exception, traceId }, '처리되지 않은 오류')
    return toProblem('internal', traceId)
  }
}
