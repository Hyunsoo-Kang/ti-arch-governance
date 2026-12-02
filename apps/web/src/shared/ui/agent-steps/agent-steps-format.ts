// Kokonut UI AI Loading State v2.0.0(MIT, kokonutui.com)의 동작을 옮김 — 화면과 떨어진 순수 계산만 둔다.

export type AgentStepStatus = 'pending' | 'running' | 'done' | 'error'

export interface AgentStep {
  id: string
  label: string
  status: AgentStepStatus
  detail?: string[]
}

export interface AgentStepsLabels {
  preparing: string
  workedFor: (duration: string) => string
  done: string
  stoppedAt: (label: string) => string
  stepCount: (n: number) => string
  toggle: string
}

const pad2 = (n: number) => String(n).padStart(2, '0')

/** 머리의 경과 시간: "12s" / "1m 05s" */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  if (total < 60) return `${total}s`
  return `${Math.floor(total / 60)}m ${pad2(total % 60)}s`
}

/** 단계 오른쪽 소요 시간: 10초 미만은 소수 한 자리("3.2s"), 그 위는 정수 초 */
export function formatStepTime(ms: number): string {
  const tenths = Math.round(Math.max(0, ms) / 100)
  // 9.96초가 "10.0s"로 보이지 않게 반올림한 뒤에 경계를 본다
  if (tenths < 100) return `${(tenths / 10).toFixed(1)}s`
  if (tenths < 600) return `${Math.round(tenths / 10)}s`
  return formatDuration(ms)
}

export const isAllDone = (steps: AgentStep[]) => steps.length > 0 && steps.every((s) => s.status === 'done')

/**
 * 머리 제목을 고른다.
 * 실패 > 완료 > 실행 중 > (단계 사이 빈틈이면 다음 단계) > 준비 중 순서.
 * totalMs 를 모르면(이미 끝난 채로 그려짐) 완료 문구만 쓴다.
 */
export function titleOf(
  steps: AgentStep[],
  labels: Pick<AgentStepsLabels, 'preparing' | 'workedFor' | 'done' | 'stoppedAt'>,
  totalMs: number | null,
): string {
  const failed = steps.find((s) => s.status === 'error')
  if (failed) return labels.stoppedAt(failed.label)
  if (isAllDone(steps)) return totalMs === null ? labels.done : labels.workedFor(formatDuration(totalMs))
  const running = steps.find((s) => s.status === 'running')
  if (running) return running.label
  // 앞 단계가 끝나고 다음이 아직 안 켜진 찰나에 "준비 중"으로 깜빡이지 않게 한다
  if (steps.some((s) => s.status === 'done')) {
    const next = steps.find((s) => s.status === 'pending')
    if (next) return next.label
  }
  return labels.preparing
}
