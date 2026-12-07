import type { StoredAdvice } from '../../domain/advice.js'
import { REQUIREMENT_MAX } from '../../domain/request.js'
import type { RequestRecord } from '../../domain/request-record.js'
import type { DraftFact } from '../draft-check.js'
import type { AgentPart } from '../ports.js'
import { projectKeyOf } from './run-context.js'

interface AttachmentLine {
  id: string
  fileName: string
  mediaType: string
  pageCount: number | null
}

const block = (tag: string, body: string) => `<${tag}>\n${body}\n</${tag}>`

function scopeLines(request: RequestRecord): string[] {
  const lines = [
    request.stage === 'presales' ? '단계: 사전영업(RFP 전)' : '단계: RFP·요구사항',
    request.division ? `부문: ${request.division.name}(${request.division.code})` : '부문: 미정',
    request.project ? `프로젝트: ${request.project.name}(${projectKeyOf(request)})` : null,
    request.system ? `시스템: ${request.system.name}` : null,
    request.areas.length > 0 ? `관심 영역: ${request.areas.join(', ')}` : null,
  ]
  return lines.filter((line): line is string => line !== null)
}

const attachmentLine = (f: AttachmentLine) =>
  `- ${f.id} "${f.fileName}"(${f.mediaType}${f.pageCount ? `, ${f.pageCount}쪽` : ''})`

/** 요구사항·범위를 데이터 블록으로(research R13) */
export function requestPart(request: RequestRecord, files: readonly AttachmentLine[]): AgentPart {
  const attachments =
    files.length > 0 ? `${block('attachments', files.map(attachmentLine).join('\n'))}\n` : ''
  return {
    type: 'text',
    text: `${attachments}${block('scope', scopeLines(request).join('\n'))}\n${block('requirement', request.requirementText.slice(0, REQUIREMENT_MAX))}`,
  }
}

/** 047 이어가기: 사전영업 권고의 요약·가정·질문을 데이터 블록으로. RFP 권고가 가정을 대조한다 */
export function presalesPart(advice: StoredAdvice): AgentPart {
  const list = (claims: StoredAdvice['sections']['assumptions']) =>
    claims.map((c) => `- ${c.key}: ${c.statement}`).join('\n') || '- 없음'
  return {
    type: 'text',
    text: block(
      'presales',
      [
        `요약: ${advice.summary}`,
        `가정:\n${list(advice.sections.assumptions)}`,
        `고객에게 물을 질문:\n${list(advice.sections.questions)}`,
      ].join('\n'),
    ),
  }
}

/** 초안 점검 입력: 초안과 시스템이 계산한 기준선 어긋남을 데이터 블록으로 */
export function draftPart(draft: string, facts: readonly DraftFact[]): AgentPart {
  return {
    type: 'text',
    text: `${block('draft', draft)}\n${block('system_facts', JSON.stringify({ baselineConflicts: facts }))}`,
  }
}
