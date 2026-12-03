import { ParseUUIDPipe } from '@nestjs/common'
import { DomainError } from '../errors/domain-error.js'

/** UUID가 아닌 경로 값은 형식 오류(400)가 아니라 없음(404)으로 답한다 */
export const uuidOr404 = (message: string): ParseUUIDPipe =>
  new ParseUUIDPipe({ exceptionFactory: () => new DomainError('not-found', message) })
