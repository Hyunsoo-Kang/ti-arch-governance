import { describe, expect, it } from 'vitest'
import { checkFinding, checkFindingEvidence, isOpenStatus, transition } from './finding.js'

const who = (over: Partial<{ isAssignee: boolean; isCreator: boolean; isReviewer: boolean }> = {}) => ({
  isAssignee: false,
  isCreator: false,
  isReviewer: false,
  ...over,
})

describe('지적사항 전이 (FR-023)', () => {
  it('담당자가 조치 내용 10자 이상으로 조치함으로 올린다', () => {
    expect(() => transition('open', 'resolve', who({ isAssignee: true }), '짧음')).toThrow()
    expect(() =>
      transition('open', 'resolve', who({ isReviewer: true }), '캐시 계층을 이중화했습니다'),
    ).toThrow(expect.objectContaining({ code: 'forbidden' }))
    expect(
      transition('open', 'resolve', who({ isAssignee: true }), '캐시 계층을 이중화했습니다').status,
    ).toBe('resolved')
  })

  it('지적자·결재자가 종결하거나 사유와 함께 다시 연다', () => {
    expect(transition('resolved', 'close', who({ isCreator: true }), undefined).status).toBe('closed')
    expect(() => transition('resolved', 'close', who({ isAssignee: true }), undefined)).toThrow()
    expect(() => transition('resolved', 'reopen', who({ isReviewer: true }), '')).toThrow()
    expect(
      transition('resolved', 'reopen', who({ isReviewer: true }), '증빙이 설계서와 다릅니다').status,
    ).toBe('open')
    expect(() => transition('open', 'close', who({ isCreator: true }), undefined)).toThrow(
      expect.objectContaining({ code: 'conflict' }),
    )
  })

  it('수용은 결재자만, 사유와 함께', () => {
    expect(() => transition('open', 'accept', who({ isCreator: true }), '이번 범위에서는 감수함')).toThrow()
    expect(transition('open', 'accept', who({ isReviewer: true }), '이번 범위에서는 감수합니다').status).toBe(
      'accepted',
    )
    expect(() =>
      transition('closed', 'accept', who({ isReviewer: true }), '이번 범위에서는 감수합니다'),
    ).toThrow()
  })

  it('입력 검증: 제목 1~120자, 기한 날짜 형식', () => {
    expect(() => checkFinding({ title: ' ', severity: 'low' })).toThrow()
    expect(() => checkFinding({ title: 'x', severity: 'low', dueOn: '2026/12/01' })).toThrow()
    expect(checkFinding({ title: 'x', severity: 'high', dueOn: '2026-12-01' }).dueOn?.toISOString()).toBe(
      '2026-12-01T00:00:00.000Z',
    )
  })
})

describe('isOpenStatus', () => {
  it('해결 표시 뒤 종결을 기다리는 지적도 열린 것', () => {
    expect(['open', 'resolved', 'closed', 'accepted'].filter((s) => isOpenStatus(s as never))).toEqual([
      'open',
      'resolved',
    ])
  })
})

describe('지적사항 조치 증빙 링크', () => {
  const link = { name: '설계서', url: 'https://wiki.example.com/design' }

  it('조치함일 때만 증빙을 받고 5개까지 허용한다', () => {
    expect(checkFindingEvidence('resolve', [link])).toEqual([link])
    expect(checkFindingEvidence('close', [link])).toEqual([])
    expect(checkFindingEvidence('resolve', undefined)).toEqual([])
  })

  it('6개 이상이면 입력 오류다', () => {
    expect(() =>
      checkFindingEvidence(
        'resolve',
        Array.from({ length: 6 }, () => link),
      ),
    ).toThrow(
      expect.objectContaining({
        code: 'validation',
        details: { errors: [expect.objectContaining({ field: 'evidence' })] },
      }),
    )
  })

  it('주소가 http(s)가 아니면 그 링크 위치의 입력 오류다', () => {
    expect(() => checkFindingEvidence('resolve', [link, { name: '메모', url: 'ftp://x' }])).toThrow(
      expect.objectContaining({
        code: 'validation',
        details: { errors: [expect.objectContaining({ field: 'evidence.1' })] },
      }),
    )
  })
})
