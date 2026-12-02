import { describe, expect, it } from 'vitest'
import { type AgentStep, formatDuration, formatStepTime, titleOf } from './agent-steps-format'

const labels = {
  preparing: '준비 중',
  workedFor: (d: string) => `${d} 동안 조사`,
  done: '조사 끝',
  stoppedAt: (l: string) => `멈춘 곳: ${l}`,
}
const step = (id: string, status: AgentStep['status']): AgentStep => ({ id, label: `단계 ${id}`, status })

describe('agent steps 시간 표기', () => {
  it('경과 시간은 초, 1분부터 분+두 자리 초', () => {
    expect(formatDuration(0)).toBe('0s')
    expect(formatDuration(12_400)).toBe('12s')
    expect(formatDuration(65_000)).toBe('1m 05s')
    expect(formatDuration(-5)).toBe('0s')
  })

  it('단계 시간은 10초 미만만 소수 한 자리', () => {
    expect(formatStepTime(3_240)).toBe('3.2s')
    expect(formatStepTime(9_960)).toBe('10s')
    expect(formatStepTime(12_400)).toBe('12s')
    expect(formatStepTime(75_000)).toBe('1m 15s')
  })
})

describe('agent steps 머리 제목', () => {
  it('아무것도 시작 안 했으면 준비 중', () => {
    expect(titleOf([], labels, null)).toBe('준비 중')
    expect(titleOf([step('a', 'pending')], labels, null)).toBe('준비 중')
  })

  it('실행 중이면 그 단계 이름, 단계 사이 빈틈이면 다음 단계', () => {
    expect(titleOf([step('a', 'done'), step('b', 'running')], labels, null)).toBe('단계 b')
    expect(titleOf([step('a', 'done'), step('b', 'pending')], labels, null)).toBe('단계 b')
  })

  it('모두 끝나면 걸린 시간, 시간을 모르면 완료 문구', () => {
    expect(titleOf([step('a', 'done')], labels, 12_000)).toBe('12s 동안 조사')
    expect(titleOf([step('a', 'done')], labels, null)).toBe('조사 끝')
  })

  it('실패가 가장 앞선다', () => {
    expect(titleOf([step('a', 'error'), step('b', 'running')], labels, null)).toBe('멈춘 곳: 단계 a')
  })
})
