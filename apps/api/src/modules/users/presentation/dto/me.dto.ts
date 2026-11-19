import { ApiProperty } from '@nestjs/swagger'
import { ARCHITECT_AREAS, DIVISION_CODES, ROLES } from '../../../../shared/authz/index'

export class DivisionDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' }) code: string
  @ApiProperty() name: string
}

export class RoleAssignmentDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ enum: ROLES, enumName: 'Role' }) role: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea', nullable: true, type: String })
  architectArea: string | null
  @ApiProperty({ type: DivisionDto, nullable: true }) division: DivisionDto | null
  @ApiProperty({ format: 'date-time' }) grantedAt: string
}

export class MeDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() email: string
  @ApiProperty() name: string
  @ApiProperty({ enum: ['active', 'inactive'], enumName: 'UserStatus' }) status: 'active' | 'inactive'
  @ApiProperty() department: string
  @ApiProperty() jobTitle: string
  @ApiProperty({ type: DivisionDto }) signupDivision: DivisionDto
  @ApiProperty() unassigned: boolean
  @ApiProperty({ type: [RoleAssignmentDto] }) roles: RoleAssignmentDto[]
  @ApiProperty({ enum: ['light', 'dark', 'system'], enumName: 'Theme' }) theme: 'light' | 'dark' | 'system'
  @ApiProperty({ type: [String], description: '메뉴 표시용 요약. 권한 판정은 서버가 한다' })
  permissions: string[]
}
