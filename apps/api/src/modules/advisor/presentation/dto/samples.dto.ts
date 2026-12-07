import { ApiProperty } from '@nestjs/swagger'

/** 화면 예시 문장(047). 아직 만든 적이 없거나 AI가 꺼져 있으면 칸이 비고, 화면은 고정 예시를 쓴다 */
export class AiSamplesDto {
  @ApiProperty({ type: [String], description: '아무 화면에서의 채팅 예시 질문' }) chatGeneral: string[]
  @ApiProperty({ type: [String], description: '원칙·ADR·기준선 화면의 채팅 예시 질문' })
  chatArtifact: string[]
  @ApiProperty({ type: [String], description: '프로젝트 화면의 채팅 예시 질문' }) chatProject: string[]
  @ApiProperty({ type: [String], description: '시스템 화면의 채팅 예시 질문' }) chatSystem: string[]
  @ApiProperty({ type: [String], description: 'AI 권고 결과 화면의 채팅 예시 질문' }) chatAdvice: string[]
  @ApiProperty({ type: [String], description: '채팅 입력창 안내 문구' }) chatPlaceholder: string[]
  @ApiProperty({ type: [String], description: '사전영업 요구사항 예시' }) presalesRequirement: string[]
  @ApiProperty({ type: [String], description: 'RFP 요구사항 예시' }) rfpRequirement: string[]
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) generatedAt: string | null
}
