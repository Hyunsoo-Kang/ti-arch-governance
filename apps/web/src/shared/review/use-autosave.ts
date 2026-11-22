'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '@/shared/lib/api/problem'

export type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error' | 'conflict'

const DELAY_MS = 1500

export function useAutosave<T>({
  value,
  save,
  onBeforeUnload,
  enabled,
}: {
  value: T
  save: (value: T) => Promise<void>
  onBeforeUnload: (value: T) => void
  enabled: boolean
}) {
  const [state, setState] = useState<SaveState>('idle')
  const latest = useRef(value)
  const saved = useRef(JSON.stringify(value))
  const timer = useRef<number | null>(null)
  const running = useRef<Promise<void> | null>(null)

  const flush = useCallback(async () => {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
    const snapshot = latest.current
    const serialized = JSON.stringify(snapshot)
    if (serialized === saved.current) return
    if (running.current) await running.current
    setState('saving')
    const job = save(snapshot)
      .then(() => {
        saved.current = serialized
        setState(JSON.stringify(latest.current) === serialized ? 'saved' : 'dirty')
      })
      .catch((error: unknown) => {
        setState(error instanceof ApiError && error.code === 'conflict' ? 'conflict' : 'error')
      })
      .finally(() => {
        running.current = null
      })
    running.current = job
    await job
  }, [save])

  useEffect(() => {
    latest.current = value
    if (!enabled || JSON.stringify(value) === saved.current) return
    setState((s) => (s === 'conflict' ? s : 'dirty'))
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void flush(), DELAY_MS)
  }, [enabled, flush, value])

  useEffect(() => {
    const handler = () => {
      if (enabled && JSON.stringify(latest.current) !== saved.current) onBeforeUnload(latest.current)
    }
    window.addEventListener('pagehide', handler)
    return () => window.removeEventListener('pagehide', handler)
  }, [enabled, onBeforeUnload])

  const markSaved = useCallback((next: T) => {
    saved.current = JSON.stringify(next)
    latest.current = next
    setState('saved')
  }, [])

  return { state, flush, markSaved }
}
