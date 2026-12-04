'use client'

import { useState } from 'react'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import type { LoadingState } from '@/shared/ui/motion/loading-button'

/**
 * 제출·변경 한 번의 진행 상태와 실패 메시지. 화면마다 복사되던
 * `상태 설정 → try { await … } catch { setError(problem(cause)) }`를 한곳에 둔다.
 *
 * - `run(action)`: 진행 중으로 바꾸고 이전 오류를 지운 뒤 action을 기다린다. 성공하면 `success`로 두고
 *   true, 실패하면 `idle`로 돌아가 문제 메시지를 남기고 false. 성공 뒤 닫기·새로고침은 action 안에서
 *   하거나 반환값을 보고 호출처가 한다.
 * - `state`는 LoadingButton에 그대로 넘긴다. 성공 표시를 거두고 다시 누를 수 있게 하려면 `reset()`.
 */
export function useSubmit() {
  const problem = useProblemMessage()
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<unknown>): Promise<boolean> {
    setState('loading')
    setError(null)
    try {
      await action()
      setState('success')
      return true
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
      return false
    }
  }

  return {
    run,
    state,
    busy: state === 'loading',
    error,
    /** 대화 상자를 닫을 때처럼 지난 실패 메시지만 지운다 */
    clearError: () => setError(null),
    /** 성공 표시를 거두고 처음 상태로 */
    reset: () => {
      setState('idle')
      setError(null)
    },
  }
}
