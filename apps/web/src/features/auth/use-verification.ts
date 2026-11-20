'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '@/shared/lib/api/problem'
import type { LoadingState } from '@/shared/ui/motion/loading-button'
import type { OtpStatus } from '@/shared/ui/motion/otp-code'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { useResendTimer } from './use-resend-timer'

const SUCCESS_HOLD_MS = 900

export function useVerification(check: (code: string) => Promise<unknown>) {
  const message = useProblemMessage()
  const timer = useResendTimer()
  const [sendState, setSendState] = useState<LoadingState>('idle')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [channel, setChannel] = useState<'email' | 'sms'>('email')
  const [simulated, setSimulated] = useState(false)
  const [code, setCode] = useState('')
  const [status, setStatus] = useState<OtpStatus>('idle')
  const [error, setError] = useState<string | undefined>()
  const onWaitOver = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (timer.remaining > 0 || !onWaitOver.current) return
    onWaitOver.current()
    onWaitOver.current = null
  }, [timer.remaining])

  const send = useCallback(
    async (
      request: () => Promise<{ sentTo: string; channel: 'email' | 'sms'; simulated: boolean }>,
      clearLimit?: () => void,
    ): Promise<string | null> => {
      setSendState('loading')
      onWaitOver.current = null
      try {
        const result = await request()
        setSendState('success')
        setSentTo(result.sentTo)
        setChannel(result.channel)
        setSimulated(result.simulated)
        setCode('')
        setStatus('idle')
        setError(undefined)
        timer.start()
        window.setTimeout(() => setSendState('idle'), SUCCESS_HOLD_MS)
        return null
      } catch (cause) {
        setSendState('idle')
        if (cause instanceof ApiError && cause.code === 'rate-limited' && cause.retryAfterSeconds) {
          timer.start(cause.retryAfterSeconds)
          onWaitOver.current = clearLimit ?? null
        }
        return message(cause)
      }
    },
    [message, timer],
  )

  const input = useCallback(
    (next: string) => {
      setCode(next)
      setError(undefined)
      if (next.length < 6) {
        setStatus('idle')
        return
      }
      setStatus('checking')
      check(next).then(
        () => setStatus('verified'),
        (cause: unknown) => {
          setStatus('error')
          setError(message(cause))
        },
      )
    },
    [check, message],
  )

  const reset = useCallback(() => {
    setSentTo(null)
    setCode('')
    setStatus('idle')
    setError(undefined)
    setSendState('idle')
  }, [])

  return {
    sendState,
    sentTo,
    channel,
    simulated,
    code,
    status,
    error,
    resendIn: timer.remaining,
    send,
    input,
    reset,
  }
}

export const SUCCESS_HOLD = SUCCESS_HOLD_MS
