'use client'

import { useCallback, useEffect, useState } from 'react'

export function useResendTimer(initialSeconds = 60) {
  const [remaining, setRemaining] = useState(0)

  useEffect(() => {
    if (remaining <= 0) return
    const id = window.setTimeout(() => setRemaining((s) => s - 1), 1000)
    return () => window.clearTimeout(id)
  }, [remaining])

  const start = useCallback((seconds = initialSeconds) => setRemaining(seconds), [initialSeconds])
  return { remaining, start }
}
