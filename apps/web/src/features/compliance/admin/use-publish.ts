'use client'

import { useState } from 'react'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import type { LoadingState } from '@/shared/ui/motion/loading-button'

const SETTLE_MS = 900

export function usePublish(call: () => Promise<unknown>, onPublished: () => void) {
  const problem = useProblemMessage()
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)

  async function publish() {
    setState('loading')
    setError(null)
    try {
      await call()
      setState('success')
      window.setTimeout(() => {
        setState('idle')
        onPublished()
      }, SETTLE_MS)
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  return { state, error, publish }
}
