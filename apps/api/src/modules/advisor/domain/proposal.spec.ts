import { describe, expect, it } from 'vitest'
import {
  buildMatrix,
  classifyToken,
  dropTokens,
  matrixCounts,
  matrixCsv,
  mergeRequirements,
  outlineSubmission,
  proposalMarkdown,
  readableTokens,
  requirementFromPrincipleName,
  tokensOf,
} from './proposal.js'

describe('제안 초안 토큰 (054 명세 4)', () => {
  it('인용·RFP 쪽·가정을 가른다', () => {
    expect(classifyToken('ADR-0002@v1')).toEqual({ kind: 'citation', ref: 'ADR-0002@v1' })
    expect(classifyToken('BSL-TA-0001@v1 #24')).toEqual({ kind: 'citation', ref: 'BSL-TA-0001@v1 #24' })
    expect(classifyToken('RFP p.12')).toEqual({ kind: 'rfp', page: 12 })
    expect(classifyToken(' 가정 A-3 ')).toEqual({ kind: 'assumption', key: 'A-3' })
    expect(tokensOf('A ⟦RFP p.3⟧ B ⟦PRN-TA-0016@v1⟧')).toHaveLength(2)
  })

  it('떨어진 토큰만 지우고 문장은 남긴다', () => {
    const body = 'WAS는 컨테이너로 옮긴다⟦ADR-0002@v1⟧⟦ADR-9999@v1⟧.'
    const kept = dropTokens(body, (t) => t.kind !== 'citation' || t.ref !== 'ADR-9999@v1')
    expect(kept).toBe('WAS는 컨테이너로 옮긴다⟦ADR-0002@v1⟧.')
  })

  it('내보내기는 사람이 읽는 꼴, 참고 사례는 표시', () => {
    const text = '근거⟦ADR-0002@v1⟧ 항목⟦BSL-TA-0001@v1 #24⟧ 쪽⟦RFP p.12⟧ 가정⟦가정 A-1⟧ 사례⟦ADR-0007@v2⟧'
    expect(readableTokens(text, (ref) => ref.startsWith('ADR-0007'))).toBe(
      '근거(ADR-0002) 항목(BSL-TA-0001 #24) 쪽(RFP p.12) 가정(가정 A-1) 사례(참고 사례 ADR-0007)',
    )
  })
})

describe('요구사항 (054 명세 2-1)', () => {
  it('원칙 이름의 [번호]를 읽는다', () => {
    expect(requirementFromPrincipleName('[REQ-INF-001] 일정 내 안정적 전환')).toEqual({
      id: 'REQ-INF-001',
      title: '일정 내 안정적 전환',
    })
    expect(requirementFromPrincipleName('[Ⅲ.2] 인프라 요건')?.id).toBe('Ⅲ.2')
    expect(requirementFromPrincipleName('클라우드는 감독규정을 따른다')).toBeNull()
  })

  it('RFP 것을 앞에 두고 원칙에서 빠진 것만 더한다(번호는 대소문자·공백 무시)', () => {
    const merged = mergeRequirements(
      [{ id: 'PER-1', title: '성능관리', page: 6, technical: true }],
      ['[per-1] 성능관리(검증)', '[QUR-4] 개발표준 준수', '이름에 번호 없음'],
    )
    expect(merged.map((r) => [r.id, r.source])).toEqual([
      ['PER-1', 'rfp'],
      ['QUR-4', 'principle'],
    ])
  })

  it('대응 전략이 있는 요구사항은 원칙 인용을 달고 기술로 본다(061)', () => {
    const merged = mergeRequirements(
      [
        { id: 'REQ-INF-001', title: '오픈일정', page: 3, technical: false },
        { id: 'PER-1', title: '성능관리', page: 6, technical: true },
      ],
      [],
      [{ requirementId: 'req-inf-001', citation: 'PRN-TA-0001@v1' }],
    )
    expect(merged[0]).toMatchObject({ id: 'REQ-INF-001', technical: true, response: 'PRN-TA-0001@v1' })
    expect(merged[1]?.response).toBeUndefined()
  })
})

describe('추적표 (054 명세 3)', () => {
  const requirements = [
    { id: 'REQ-INF-016', title: '클라우드 전환', page: 4, technical: true, source: 'rfp' as const },
    { id: 'REQ-INF-001', title: '일정 준수', page: 3, technical: false, source: 'rfp' as const },
    { id: 'PER-3', title: '자원 사용률', page: 6, technical: true, source: 'rfp' as const },
  ]

  it('여러 장 중 가장 나은 상태, 다루지 않은 것은 기술이면 미대응·아니면 범위 밖', () => {
    const matrix = buildMatrix(requirements, [
      { sectionKey: 'compute', requirementId: 'REQ-INF-016', status: 'partial', note: '일부' },
      { sectionKey: 'migration', requirementId: 'req-inf-016', status: 'met', note: '파동 전환' },
    ])
    expect(matrix.map((r) => [r.requirementId, r.status, r.sectionKey])).toEqual([
      ['REQ-INF-016', 'met', 'migration'],
      ['REQ-INF-001', 'out_of_scope', null],
      ['PER-3', 'unmet', null],
    ])
    expect(matrixCounts(matrix)).toEqual({ met: 1, partial: 0, unmet: 1, out_of_scope: 1 })
  })

  it('CSV는 BOM·한글 상태·따옴표 처리', () => {
    const csv = matrixCsv(
      [
        {
          requirementId: 'PER-3',
          title: 'CPU, 메모리',
          status: 'met',
          sectionKey: 'compute',
          note: '50% 이하⟦RFP p.6⟧',
        },
      ],
      () => '컴퓨트',
    )
    expect(csv.startsWith('﻿요구사항,')).toBe(true)
    expect(csv).toContain('PER-3,"CPU, 메모리",충족,컴퓨트,50% 이하(RFP p.6)')
  })
})

describe('골격 제출 (054 명세 2)', () => {
  it('관심사는 4~10개, 키는 영문 소문자', () => {
    const base = {
      summary: '요약',
      requirements: [],
      decisions: Array.from({ length: 3 }, (_, i) => ({
        title: `결정 ${i}`,
        decision: 'd',
        alternatives: [],
        rationale: 'r',
        citations: [],
      })),
      assumptions: [],
      questions: [],
    }
    const concern = (key: string) => ({ key, title: key, requirementIds: [] })
    expect(outlineSubmission.safeParse({ ...base, concerns: ['a1', 'b1', 'c1'].map(concern) }).success).toBe(
      false,
    )
    expect(
      outlineSubmission.safeParse({
        ...base,
        concerns: ['compute', 'data', 'security', 'ai-platform'].map(concern),
      }).success,
    ).toBe(true)
    expect(
      outlineSubmission.safeParse({ ...base, concerns: ['Compute', 'data', 'security', 'x1'].map(concern) })
        .success,
    ).toBe(false)
  })
})

describe('마크다운 내보내기', () => {
  it('장마다 ## 제목, 토큰은 읽는 꼴', () => {
    expect(proposalMarkdown('삼성생명 제안', [{ title: '컴퓨트', body: '컨테이너⟦ADR-0002@v1⟧\n' }])).toBe(
      '# 삼성생명 제안\n\n## 컴퓨트\n\n컨테이너(ADR-0002)\n',
    )
  })
})
