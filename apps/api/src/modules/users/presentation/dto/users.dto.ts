import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator'
import {
  ARCHITECT_AREAS,
  type ArchitectArea,
  DIVISION_CODES,
  type DivisionCode,
  ROLES,
  type Role,
} from '../../../../shared/authz/index.js'
import { RoleAssignmentDto, TeamRefDto } from './me.dto.js'

const STATUSES = ['active', 'inactive'] as const

export class UserSummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() email: string
  @ApiProperty() name: string
  @ApiProperty({ enum: STATUSES, enumName: 'UserStatus' }) status: 'active' | 'inactive'
  @ApiProperty({ type: String, nullable: true }) jobTitle: string | null
  @ApiProperty({ example: '010-****-1234', description: '가운데를 가린 휴대폰 번호' }) phone: string
  @ApiProperty({ type: TeamRefDto }) team: TeamRefDto
  @ApiProperty() unassigned: boolean
}

export class UserDetailDto extends UserSummaryDto {
  @ApiProperty({ type: [RoleAssignmentDto] }) roles: RoleAssignmentDto[]
}

export class UserPageDto {
  @ApiProperty({ type: [UserDetailDto] }) items: UserDetailDto[]
  @ApiProperty({ description: '조건에 맞는 전체 사용자 수' }) total: number
  @ApiProperty({ minimum: 1 }) page: number
  @ApiProperty({ minimum: 1, maximum: 100 }) limit: number
}

export class ListUsersQueryDto {
  @ApiPropertyOptional({ maxLength: 100, description: '이름·이메일 부분 일치' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string

  @ApiPropertyOptional({ description: '활성 역할이 없는 사용자만' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  unassigned?: boolean

  @ApiPropertyOptional({ enum: STATUSES, enumName: 'UserStatus' })
  @IsOptional()
  @IsIn(STATUSES)
  status?: 'active' | 'inactive'

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number
}

export class RoleGrantDto {
  @ApiProperty({ enum: ROLES, enumName: 'Role' })
  @IsIn(ROLES)
  role: Role

  @ApiPropertyOptional({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea', description: 'architect만 필수' })
  @IsOptional()
  @IsIn(ARCHITECT_AREAS)
  architectArea?: ArchitectArea

  @ApiPropertyOptional({
    enum: DIVISION_CODES,
    enumName: 'DivisionCode',
    description: 'admin·auditor는 생략, 나머지는 필수',
  })
  @IsOptional()
  @IsIn(DIVISION_CODES)
  divisionCode?: DivisionCode
}

export class UserStatusDto {
  @ApiProperty({ enum: STATUSES, enumName: 'UserStatus' })
  @IsIn(STATUSES)
  status: 'active' | 'inactive'
}

export class MeDto extends UserDetailDto {
  @ApiProperty({ enum: ['light', 'dark', 'system'], enumName: 'Theme' }) theme: 'light' | 'dark' | 'system'
  @ApiProperty({ type: [String], description: '메뉴 표시용 요약. 권한 판정은 서버가 한다' })
  permissions: string[]
}

export class PreferencesDto {
  @ApiProperty({ enum: ['light', 'dark', 'system'], enumName: 'Theme' })
  @IsIn(['light', 'dark', 'system'])
  theme: 'light' | 'dark' | 'system'
}
