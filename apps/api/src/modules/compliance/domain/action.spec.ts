import { describe, expect, it } from 'vitest'
import {
  checkAction,
  checkActionLinks,
  isOpenAction,
  isOverdueAction,
  moveAction,
  remediated,
} from './action.js'

const assignee = { isAssignee: true, isOverseer: false }
const overseer = { isAssignee: false, isOverseer: true }
const NOTE = '설정을 바꾸고 재배포했습니다'

describe('시정 조치 (data-model ComplianceAction.status·itemKeys, ComplianceActionEvent.kind·note)', () => {
  it('open → resolved(조치 담당자, 조치 내용 10자 이상) → closed(평가 담당·결재자)', () => {
    expect(() => moveAction('open', 'resolve', assignee, '짧음')).toThrow()
    expect(() => moveAction('open', 'resolve', overseer, NOTE)).toThrow()
    expect(moveAction('open', 'resolve', assignee, NOTE)).toEqual({
      status: 'resolved',
      kind: 'resolved',
      note: NOTE,
    })
    expect(() => moveAction('resolved', 'close', assignee, undefined)).toThrow()
    expect(moveAction('resolved', 'close', overseer, undefined)).toMatchObject({
      status: 'closed',
      note: null,
    })
    expect(() => moveAction('open', 'close', overseer, undefined)).toThrow()
  })

  it('다시 열기는 조치함·종결에서 사유와 함께', () => {
    expect(() => moveAction('resolved', 'reopen', overseer, '')).toThrow()
    expect(moveAction('closed', 'reopen', overseer, '조치가 운영에 반영되지 않음')).toMatchObject({
      status: 'open',
      kind: 'reopened',
    })
    expect(() => moveAction('open', 'reopen', overseer, '조치가 운영에 반영되지 않음')).toThrow()
    expect(() => moveAction('resolved', 'reopen', assignee, '조치가 운영에 반영되지 않음')).toThrow()
  })

  it('관련 항목은 그 버전에서 미준수로 판정된 항목이어야 한다', () => {
    const input = { title: '로그 중앙화', itemKeys: ['K-2'], dueOn: '2027-03-31' }
    expect(checkAction(input, new Set(['K-2'])).itemKeys).toEqual(['K-2'])
    expect(() => checkAction(input, new Set(['K-1']))).toThrow()
    expect(() => checkAction({ ...input, itemKeys: [] }, new Set(['K-2']))).toThrow()
    expect(() => checkAction({ ...input, dueOn: '2027-13-01' }, new Set(['K-2']))).toThrow()
    expect(() => checkAction({ ...input, title: '' }, new Set(['K-2']))).toThrow()
  })

  it('조치 증빙 링크는 5개까지, http(s)만', () => {
    expect(checkActionLinks([{ name: 'PR', url: 'https://git.example.com/pr/1' }])).toHaveLength(1)
    expect(() => checkActionLinks([{ name: 'x', url: 'file:///a' }])).toThrow()
    expect(() =>
      checkActionLinks(Array.from({ length: 6 }, () => ({ name: 'x', url: 'https://x/a' }))),
    ).toThrow()
  })

  it('시정 완료: 모두 종결일 때만', () => {
    expect(remediated([])).toBe(false)
    expect(remediated(['closed', 'resolved'])).toBe(false)
    expect(remediated(['closed', 'closed'])).toBe(true)
  })
})

describe('isOpenAction', () => {
  it('종결되기 전(해결 표시 포함)은 열린 조치', () => {
    expect((['open', 'resolved', 'closed'] as const).filter(isOpenAction)).toEqual(['open', 'resolved'])
  })
})

describe('isOverdueAction', () => {
  it('열린 조치의 기한(KST 날짜)이 오늘보다 앞서면 초과', () => {
    expect(isOverdueAction('open', '2026-03-01', '2026-03-02')).toBe(true)
    expect(isOverdueAction('resolved', '2026-03-01', '2026-03-02')).toBe(true)
    expect(isOverdueAction('open', '2026-03-02', '2026-03-02')).toBe(false)
  })

  it('종결된 조치는 기한이 지나도 초과가 아니다', () => {
    expect(isOverdueAction('closed', '2026-03-01', '2026-03-02')).toBe(false)
  })
})
