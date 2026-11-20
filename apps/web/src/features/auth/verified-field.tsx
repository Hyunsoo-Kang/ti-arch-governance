'use client'

import { useTranslations } from 'next-intl'
import { type ReactNode, useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { CheckBadge } from '@/shared/ui/motion/check-badge'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { OtpCode, type OtpStatus } from '@/shared/ui/motion/otp-code'
import { formatWait, WordRoll } from '@/shared/ui/motion/word-roll'

const SEND_WIDTH = 116
const SETTLE_MS = 1300
const COLLAPSE_MS = 500

export function VerifiedField({
  input,
  verifiedLabel,
  canSend,
  sendLabel,
  sendState,
  resendIn,
  sentTo,
  otpLabel,
  otpHint,
  code,
  status,
  error,
  onSend,
  onCode,
}: {
  input: (trailing: ReactNode) => ReactNode
  verifiedLabel: string
  canSend: boolean
  sendLabel: string
  sendState: LoadingState
  resendIn: number
  sentTo: string | null
  otpLabel: string
  otpHint: string
  code: string
  status: OtpStatus
  error?: string | undefined
  onSend: () => void
  onCode: (code: string) => void
}) {
  const t = useTranslations('auth')
  const verified = status === 'verified'
  const [settled, setSettled] = useState(false)
  const [gone, setGone] = useState(false)
  useEffect(() => {
    if (!verified) {
      setSettled(false)
      setGone(false)
      return
    }
    const timers = [
      window.setTimeout(() => setSettled(true), SETTLE_MS),
      window.setTimeout(() => setGone(true), SETTLE_MS + COLLAPSE_MS),
    ]
    return () => timers.forEach((id) => window.clearTimeout(id))
  }, [verified])
  const otpOpen = sentTo !== null && !settled
  const showButton = canSend && !verified
  const waiting = resendIn > 0
  const label = waiting ? <WordRoll text={formatWait(resendIn)} /> : sentTo ? t('resendShort') : sendLabel

  return (
    <div className="grid gap-3">
      <div className="flex items-start">
        <div className="min-w-0 flex-1">{input(settled ? <CheckBadge label={verifiedLabel} /> : null)}</div>
        <div
          aria-hidden={!showButton}
          className="overflow-hidden pt-1 transition-[width,opacity,margin] duration-300 ease-[cubic-bezier(0.34,1.4,0.64,1)]"
          style={{
            width: showButton ? SEND_WIDTH : 0,
            opacity: showButton ? 1 : 0,
            marginLeft: showButton ? 8 : 0,
          }}
        >
          <LoadingButton
            type="button"
            width={SEND_WIDTH}
            state={sendState}
            successLabel={t('sent')}
            disabled={!showButton || waiting}
            tabIndex={showButton ? 0 : -1}
            onClick={onSend}
          >
            <span className="text-sm">{label}</span>
          </LoadingButton>
        </div>
      </div>
      <div
        className={cn(
          'grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]',
          otpOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
        )}
        inert={!otpOpen}
      >
        <div className="overflow-hidden">
          {sentTo && !gone ? (
            <div className="pt-1 pb-1">
              <OtpCode
                label={otpLabel}
                hint={otpHint}
                error={error}
                value={code}
                status={status}
                verifiedLabel={t('verified')}
                onChange={onCode}
              />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
