import { applyDecorators } from '@nestjs/common'
import { ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { IsInt, IsOptional, Max, Min } from 'class-validator'

export const FIRST_PAGE = 1
export const DEFAULT_PAGE_LIMIT = 20
export const MAX_PAGE_LIMIT = 100

export function PageNumber(): PropertyDecorator {
  return applyDecorators(
    Min(1),
    IsInt(),
    Type(() => Number),
    IsOptional(),
    ApiPropertyOptional({ minimum: 1, default: FIRST_PAGE }),
  )
}

export function PageLimit(): PropertyDecorator {
  return applyDecorators(
    Max(MAX_PAGE_LIMIT),
    Min(1),
    IsInt(),
    Type(() => Number),
    IsOptional(),
    ApiPropertyOptional({ minimum: 1, maximum: MAX_PAGE_LIMIT, default: DEFAULT_PAGE_LIMIT }),
  )
}

export function pageOf(query: { page?: number; limit?: number }): { page: number; limit: number } {
  return { page: query.page ?? FIRST_PAGE, limit: query.limit ?? DEFAULT_PAGE_LIMIT }
}
