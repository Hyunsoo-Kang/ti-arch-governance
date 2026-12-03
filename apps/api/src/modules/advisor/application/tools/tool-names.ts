/** 제출 도구: 부르면 실행이 끝나고 입력이 곧 결과다(research R2) */
export const SUBMIT_TOOLS = {
  scope: 'propose_scope',
  advice: 'submit_advice',
  findings: 'submit_findings',
  layout: 'submit_layout',
} as const
export type SubmitToolName = (typeof SUBMIT_TOOLS)[keyof typeof SUBMIT_TOOLS]

export const CHECK_TECHNOLOGIES = 'check_technologies'
