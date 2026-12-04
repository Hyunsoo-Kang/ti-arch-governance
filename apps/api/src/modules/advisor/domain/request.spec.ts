import { describe, expect, it } from 'vitest'
import { inputHash, type HashInput } from './input-hash.js'
import { canMove, displayId, isAbandoned, isStalled, move, sourcesOf } from './request.js'

describe('요청 상태 (data-model AiRequest.status·AiRequest.failure)', () => {
  it('허용된 전이만 한다', () => {
    expect(canMove('queued', 'scoping')).toBe(true)
    expect(canMove('queued', 'researching')).toBe(true)
    expect(canMove('scoping', 'awaiting_scope')).toBe(true)
    expect(canMove('awaiting_scope', 'researching')).toBe(true)
    expect(canMove('awaiting_scope', 'canceled')).toBe(true)
    expect(canMove('verifying', 'completed')).toBe(true)
    expect(canMove('completed', 'failed')).toBe(false)
    expect(canMove('awaiting_scope', 'failed')).toBe(false)
    expect(canMove('researching', 'awaiting_scope')).toBe(false)
    expect(() => move('failed', 'queued')).toThrow()
  })

  it('사람 확인 대기는 시간 초과 대상이 아니다', () => {
    const last = new Date('2027-01-01T00:00:00Z')
    const later = new Date('2027-01-01T00:06:00Z')
    expect(isStalled('researching', last, later)).toBe(true)
    expect(isStalled('researching', last, new Date('2027-01-01T00:04:00Z'))).toBe(false)
    expect(isStalled('awaiting_scope', last, later)).toBe(false)
    expect(isStalled('completed', last, later)).toBe(false)
  })

  it('표시 ID', () => {
    expect(displayId('01a2b3c4-0000-7000-8000-0000deadbeef')).toBe('AI-deadbeef')
  })
})

describe('입력 해시 (data-model AiRequest.input_hash)', () => {
  const base: HashInput = {
    kind: 'advice',
    requirement: '정산 배치',
    attachments: [
      { sha256: 'a', sendMode: 'original' },
      { sha256: 'b', sendMode: 'masked_text' },
    ],
    divisionCode: 'FIN',
    projectKey: 'FIN/NGB',
    systemId: null,
    areas: ['TA', 'AA'],
    target: null,
  }
  it('순서와 앞뒤 공백은 결과를 바꾸지 않는다', () => {
    expect(
      inputHash({
        ...base,
        requirement: ' 정산 배치 ',
        attachments: [...base.attachments].reverse(),
        areas: ['AA', 'TA'],
      }),
    ).toBe(inputHash(base))
  })
  it('범위·전송 방식·내용이 다르면 바뀐다', () => {
    const h = inputHash(base)
    expect(inputHash({ ...base, projectKey: null })).not.toBe(h)
    expect(
      inputHash({
        ...base,
        attachments: [
          { sha256: 'a', sendMode: 'masked_text' },
          { sha256: 'b', sendMode: 'masked_text' },
        ],
      }),
    ).not.toBe(h)
    expect(inputHash({ ...base, requirement: '정산 배치 2' })).not.toBe(h)
  })
})

describe('sourcesOf', () => {
  it('전이표를 뒤집어 출발 상태를 준다(저장소 조건부 갱신이 쓰는 값)', () => {
    expect(sourcesOf('researching')).toEqual(['queued', 'scoping', 'awaiting_scope'])
    expect(sourcesOf('canceled')).toEqual(['awaiting_scope'])
    expect(sourcesOf('completed')).toEqual(['verifying'])
    expect(sourcesOf('queued')).toEqual([])
  })
})

describe('isAbandoned', () => {
  const now = new Date('2026-12-04T00:00:00Z')
  it('범위 확인 대기만, 7일이 지나야 만료', () => {
    expect(isAbandoned('awaiting_scope', new Date('2026-11-26T00:00:00Z'), now)).toBe(true)
    expect(isAbandoned('awaiting_scope', new Date('2026-11-28T00:00:00Z'), now)).toBe(false)
    expect(isAbandoned('researching', new Date('2026-11-01T00:00:00Z'), now)).toBe(false)
  })
})
