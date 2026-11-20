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
