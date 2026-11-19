import { applyDecorators } from '@nestjs/common'
import { ApiProperty, ApiResponse } from '@nestjs/swagger'

export class FieldErrorDto {
  @ApiProperty() field: string
  @ApiProperty() message: string
}

export class ProblemDto {
  @ApiProperty({ example: '/problems/validation' }) type: string
  @ApiProperty() title: string
  @ApiProperty() status: number
  @ApiProperty({ required: false }) detail?: string
  @ApiProperty() traceId: string
  @ApiProperty({ type: [FieldErrorDto], required: false }) errors?: FieldErrorDto[]
}

export function ApiProblems(...statuses: number[]): MethodDecorator & ClassDecorator {
  return applyDecorators(
    ...statuses.map((status) =>
      ApiResponse({ status, description: 'RFC 9457 Problem Details', type: ProblemDto, content: undefined }),
    ),
  )
}
