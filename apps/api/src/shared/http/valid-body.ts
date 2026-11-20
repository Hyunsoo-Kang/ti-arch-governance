import { Body, Query, type Type, ValidationPipe } from '@nestjs/common'
import { validationExceptionFactory } from '../problem/validation.js'

export const VALIDATION_OPTIONS = {
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: validationExceptionFactory,
} as const

// 빌드 도구가 데코레이터 메타데이터를 만들지 않아도 DTO 검증이 빠지지 않도록 타입을 직접 넘긴다
export function ValidBody(type: Type): ParameterDecorator {
  return Body(new ValidationPipe({ ...VALIDATION_OPTIONS, expectedType: type }))
}

export function ValidQuery(type: Type): ParameterDecorator {
  return Query(new ValidationPipe({ ...VALIDATION_OPTIONS, expectedType: type }))
}
