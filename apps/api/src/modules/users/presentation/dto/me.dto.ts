import { ApiProperty } from '@nestjs/swagger'
import { ARCHITECT_AREAS, DIVISION_CODES, ROLES } from '../../../../shared/authz/index.js'

export class DivisionDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' }) code: string
  @ApiProperty() name: string
}

export class OrgUnitRefDto {
  @ApiProperty({ example: 'DIT' }) code: string
  @ApiProperty({ example: 'DX컨설팅담당' }) name: string
}

export class TeamRefDto {
  @ApiProperty({ example: 'DTI' }) code: string
  @ApiProperty({ example: 'TI팀' }) name: string
  @ApiProperty({ type: OrgUnitRefDto }) orgUnit: OrgUnitRefDto
}

export class OrgTeamDto {
  @ApiProperty({ example: 'DTI' }) code: string
  @ApiProperty({ example: 'TI팀' }) name: string
}

export class OrgUnitDto {
  @ApiProperty({ example: 'DIT' }) code: string
  @ApiProperty({ example: 'DX컨설팅담당' }) name: string
  @ApiProperty({ type: [OrgTeamDto] }) teams: OrgTeamDto[]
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
  @ApiProperty({ type: String, nullable: true }) jobTitle: string | null
  @ApiProperty({ example: '010-****-1234', description: '가운데를 가린 휴대폰 번호' }) phone: string
  @ApiProperty({ type: TeamRefDto }) team: TeamRefDto
  @ApiProperty() unassigned: boolean
  @ApiProperty({ type: [RoleAssignmentDto] }) roles: RoleAssignmentDto[]
  @ApiProperty({ enum: ['light', 'dark', 'system'], enumName: 'Theme' }) theme: 'light' | 'dark' | 'system'
  @ApiProperty({ type: [String], description: '메뉴 표시용 요약. 권한 판정은 서버가 한다' })
  permissions: string[]
}
