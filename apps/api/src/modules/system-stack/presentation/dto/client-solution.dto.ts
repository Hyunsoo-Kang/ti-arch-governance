import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import { toBool } from '../../../../shared/http/query-transforms.js'
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator'
import { ANSWERS, JDKS, VERDICTS } from '../../domain/solution.js'

const PRIORITIES = ['high', 'medium', 'low'] as const
const answer = (description: string) => ApiProperty({ enum: ANSWERS, enumName: 'AnswerState', description })

export class VerdictDto {
  @ApiProperty({
    enum: VERDICTS,
    enumName: 'TransitionVerdict',
    description: 'ok 가능 · blocked 불가 · unknown 미정',
  })
  verdict: string
  @ApiProperty({ type: [String], description: '불가를 만든 솔루션' }) blockedBy: string[]
  @ApiProperty({ type: [String], description: '확인 중이라 미정을 만든 솔루션' }) checking: string[]
}

export class JdkVerdictDto extends VerdictDto {
  @ApiProperty({ enum: JDKS, enumName: 'JdkVersion' }) version: string
}

export class TransitionDto {
  @ApiProperty() solutionCount: number
  @ApiProperty({ type: [JdkVerdictDto] }) jdk: JdkVerdictDto[]
  @ApiProperty({ enum: JDKS, enumName: 'JdkVersion', nullable: true, description: '가능한 가장 높은 JDK' })
  highestJdk: string | null
  @ApiProperty({ type: VerdictDto, description: 'Spring Boot 3(jakarta + JDK 17 이상)' }) boot3: VerdictDto
  @ApiProperty({ type: VerdictDto, description: 'Spring Boot 2.x(javax) 유지' }) boot2: VerdictDto
  @ApiProperty({ type: VerdictDto, description: '컨테이너 전환' }) container: VerdictDto
  @ApiProperty({ type: [String], description: '서버 교체 시 재발급이 필요한 솔루션' }) reissue: string[]
  @ApiProperty({
    type: [String],
    description: '재발급 확인 중이지만 IP·MAC·호스트 종속이라 재발급이 필요해 보이는 솔루션',
  })
  reissuePresumed: string[]
  @ApiProperty({ type: [String], description: '재개발 시 연동 방식이 바뀌는 솔루션' })
  integrationChange: string[]
  @ApiProperty({ description: '확인 중 칸 수' }) unknownCount: number
}

export class SolutionTechnologyDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
}

class SolutionDivisionDto {
  @ApiProperty() code: string
  @ApiProperty() name: string
}

class SolutionSystemDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ description: '지금은 다른 고객사 시스템(계산에서 빠짐)' }) otherClient: boolean
}

class SolutionFieldsDto {
  @answer('JDK 8 지원') jdk8: string
  @answer('JDK 11 지원') jdk11: string
  @answer('JDK 17 지원') jdk17: string
  @answer('JDK 21 지원') jdk21: string
  @answer('JDK 25 지원') jdk25: string
  @answer('javax 지원') javax: string
  @answer('jakarta 지원') jakarta: string
  @answer('재개발 시 연동 방식 변경') integrationChange: string
  @answer('라이선스 IP 종속') ipBound: string
  @answer('라이선스 MAC 종속') macBound: string
  @answer('라이선스 호스트명 종속') hostBound: string
  @answer('서버 변경 시 재발급') reissueOnServerChange: string
  @answer('컨테이너 환경 지원') containerSupport: string
}

export class ClientSolutionDto extends SolutionFieldsDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ type: SolutionTechnologyDto }) technology: SolutionTechnologyDto
  @ApiProperty({ type: String, nullable: true }) productVersion: string | null
  @ApiProperty({ type: String, nullable: true }) vendor: string | null
  @ApiProperty({ enum: PRIORITIES, enumName: 'SolutionPriority', nullable: true }) priority: string | null
  @ApiProperty() activex: boolean
  @ApiProperty({ type: String, nullable: true }) recommendedVersion: string | null
  @ApiProperty({ type: String, nullable: true }) integrationNote: string | null
  @ApiProperty({ type: String, nullable: true }) licenseBasis: string | null
  @ApiProperty({ type: String, nullable: true }) scaleOutBasis: string | null
  @ApiProperty({ type: String, nullable: true }) note: string | null
  @ApiProperty({ type: String, nullable: true }) source: string | null
  @ApiProperty({ type: [SolutionSystemDto] }) systems: SolutionSystemDto[]
  @ApiProperty() active: boolean
  @ApiProperty() version: number
  @ApiProperty({ description: '확인 중 칸 수' }) unknownCount: number
  @ApiProperty({ format: 'date-time' }) updatedAt: string
}

class SolutionClientDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty() active: boolean
  @ApiProperty({ type: SolutionDivisionDto }) division: SolutionDivisionDto
}

export class SystemTransitionDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ type: TransitionDto, nullable: true, description: '솔루션이 없으면 null(판정하지 않음)' })
  transition: TransitionDto | null
}

export class ClientSolutionsDto {
  @ApiProperty({ type: SolutionClientDto }) client: SolutionClientDto
  @ApiProperty() canEdit: boolean
  @ApiProperty({ type: [ClientSolutionDto] }) solutions: ClientSolutionDto[]
  @ApiProperty({ type: [SystemTransitionDto], description: '고객사의 시스템별 전환 가능 범위' })
  systems: SystemTransitionDto[]
}

export class SuggestedSystemDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
}

const answerInput = (description: string) => (target: object, key: string) => {
  ApiProperty({ enum: ANSWERS, enumName: 'AnswerState', description })(target, key)
  IsIn(ANSWERS)(target, key)
}

const textInput = (max: number) => (target: object, key: string) => {
  ApiPropertyOptional({ type: String, nullable: true, maxLength: max })(target, key)
  IsOptional()(target, key)
  ValidateIf((_o, v) => v !== null)(target, key)
  IsString()(target, key)
  MaxLength(max)(target, key)
}

export class SaveClientSolutionDto {
  @ApiProperty({ format: 'uuid', description: '기술 카탈로그(쓰는 중인 기술)' })
  @IsUUID()
  technologyId: string

  @textInput(60) productVersion?: string | null
  @textInput(80) vendor?: string | null

  @ApiPropertyOptional({ enum: PRIORITIES, enumName: 'SolutionPriority', nullable: true })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsIn(PRIORITIES)
  priority?: 'high' | 'medium' | 'low' | null

  @ApiProperty() @IsBoolean() activex: boolean

  @answerInput('JDK 8 지원') jdk8: 'yes' | 'no' | 'checking'
  @answerInput('JDK 11 지원') jdk11: 'yes' | 'no' | 'checking'
  @answerInput('JDK 17 지원') jdk17: 'yes' | 'no' | 'checking'
  @answerInput('JDK 21 지원') jdk21: 'yes' | 'no' | 'checking'
  @answerInput('JDK 25 지원') jdk25: 'yes' | 'no' | 'checking'
  @answerInput('javax 지원') javax: 'yes' | 'no' | 'checking'
  @answerInput('jakarta 지원') jakarta: 'yes' | 'no' | 'checking'
  @answerInput('재개발 시 연동 방식 변경') integrationChange: 'yes' | 'no' | 'checking'
  @answerInput('라이선스 IP 종속') ipBound: 'yes' | 'no' | 'checking'
  @answerInput('라이선스 MAC 종속') macBound: 'yes' | 'no' | 'checking'
  @answerInput('라이선스 호스트명 종속') hostBound: 'yes' | 'no' | 'checking'
  @answerInput('서버 변경 시 재발급') reissueOnServerChange: 'yes' | 'no' | 'checking'
  @answerInput('컨테이너 환경 지원') containerSupport: 'yes' | 'no' | 'checking'

  @textInput(100) recommendedVersion?: string | null
  @textInput(300) integrationNote?: string | null
  @textInput(200) licenseBasis?: string | null
  @textInput(200) scaleOutBasis?: string | null
  @textInput(500) note?: string | null
  @textInput(200) source?: string | null

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: '사용 시스템(그 고객사 시스템)',
    maxItems: 100,
  })
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true })
  systemIds: string[]
}

export class UpdateClientSolutionDto extends SaveClientSolutionDto {
  @ApiProperty({ description: '읽을 때 받은 version' }) @IsInt() @Min(0) version: number
}

export class SolutionVersionDto {
  @ApiProperty({ description: '읽을 때 받은 version' }) @IsInt() @Min(0) version: number
}

export class ClientSolutionsQueryDto {
  @ApiPropertyOptional({ default: false, description: '사용 중지한 솔루션도 보인다' })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  includeRetired?: boolean
}

export class SuggestSystemsQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  technologyId: string
}
