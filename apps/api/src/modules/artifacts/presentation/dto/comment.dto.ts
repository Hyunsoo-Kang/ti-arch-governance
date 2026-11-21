import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator'
import { UserRefDto } from './artifact.dto.js'

export class CommentDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ type: UserRefDto }) author: UserRefDto
  @ApiProperty({ description: '마크다운' }) body: string
  @ApiProperty({ format: 'date-time' }) createdAt: string
  @ApiProperty({ type: UserRefDto, nullable: true }) resolvedBy: UserRefDto | null
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) resolvedAt: string | null
  @ApiProperty({ type: () => [CommentDto] }) replies: CommentDto[]
}

export class AddCommentDto {
  @ApiProperty({ minLength: 1, maxLength: 4000 })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  body: string

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  parentId?: string
}
