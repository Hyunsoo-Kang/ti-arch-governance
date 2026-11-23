import { type AdrBody, emptyBody } from './adr-body.js'

export const TECH = '00000000-0000-4000-8000-000000000001'

/** 단위 테스트용 본문: 대안 2개, 2번 결정 */
export function body(overrides: Partial<AdrBody> = {}): AdrBody {
  return {
    ...emptyBody({ kind: 'divisions', codes: ['FIN'] }),
    context: '배경',
    options: [
      { no: 1, name: 'RDBMS', description: '', pros: [], cons: [] },
      { no: 2, name: '이벤트 스트리밍', description: '', pros: ['확장성'], cons: ['운영 부담'] },
    ],
    decision: { optionNo: 2, rationale: '처리량' },
    technologyIds: [TECH],
    ...overrides,
  }
}
