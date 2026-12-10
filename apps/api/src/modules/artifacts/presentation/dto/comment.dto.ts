import { COMMENT_BODY_MAX } from '@tig/rules'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator'
import { UserRefDto } from './artifact.dto.js'

export class CommentDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ type: UserRefDto }) author: UserRefDto
  @ApiProperty({ description: '마크다운' }) body: string
  @ApiProperty({ type: String, nullable: true, description: '댓글 대상 위치(예: item:7)' }) anchor:
    string | null
  @ApiProperty({ format: 'date-time' }) createdAt: string
  @ApiProperty({ type: UserRefDto, nullable: true }) resolvedBy: UserRefDto | null
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) resolvedAt: string | null
  @ApiProperty({ type: () => [CommentDto] }) replies: CommentDto[]
  @ApiProperty({ description: '지금 사용자가 지울 수 있는가(작성자, 답글 없음, 확정 전 버전)' })
  canDelete: boolean
}

export class AddCommentDto {
  @ApiProperty({ minLength: 1, maxLength: COMMENT_BODY_MAX })
  @IsString()
  @MinLength(1)
  @MaxLength(COMMENT_BODY_MAX)
  body: string

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  parentId?: string

  @ApiPropertyOptional({
    maxLength: 40,
    description: '댓글 대상 위치(예: item:7). 답글은 상위 댓글 위치를 따른다',
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  anchor?: string
}
