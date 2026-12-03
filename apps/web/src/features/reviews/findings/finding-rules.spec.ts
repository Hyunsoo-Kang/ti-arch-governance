import { describe, expect, it } from 'vitest'
import { actionsFor, groundOfCitation } from './finding-rules'

const user = (id: string) => ({ id, name: id, active: true })

describe('actionsFor', () => {
  it('열린 지적은 담당자만 조치하고 결재자는 수용할 수 있다', () => {
    const f = { status: 'open' as const, createdBy: user('a'), assignee: user('b') }
    expect(actionsFor(f, 'b', false)).toEqual(['resolve'])
    expect(actionsFor(f, 'r', true)).toEqual(['accept'])
    expect(actionsFor(f, 'x', false)).toEqual([])
  })

  it('조치된 지적은 지적자·결재자가 종결하거나 다시 연다', () => {
    const f = { status: 'resolved' as const, createdBy: user('a'), assignee: user('b') }
    expect(actionsFor(f, 'a', false)).toEqual(['close', 'reopen'])
    expect(actionsFor(f, 'r', true)).toEqual(['close', 'reopen', 'accept'])
  })
})

describe('groundOfCitation', () => {
  it('항목 번호가 있는 인용을 근거로 바꾼다', () => {
    expect(groundOfCitation('BSL-TA-0003@v2 #7')).toEqual({
      code: 'BSL-TA-0003',
      versionNo: 2,
      itemNo: 7,
      label: 'BSL-TA-0003@v2 #7',
      title: null,
      retired: false,
    })
  })

  it('형식이 맞지 않으면 null', () => {
    expect(groundOfCitation('아무 글')).toBeNull()
  })
})
