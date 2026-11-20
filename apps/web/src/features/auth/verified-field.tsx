'use client'

import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { OtpCode, type OtpStatus } from '@/shared/ui/motion/otp-code'

const SEND_WIDTH = 116

export function VerifiedField({
  input,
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
  input: ReactNode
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
  const showButton = canSend && !verified
  const label = sentTo
    ? resendIn > 0
      ? t('resendCountdown', { seconds: resendIn })
      : t('resendShort')
    : sendLabel

  return (
    <div className="grid gap-3">
      <div className="flex items-start">
        <div className="min-w-0 flex-1">{input}</div>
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
            disabled={!showButton || (sentTo !== null && resendIn > 0)}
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
          sentTo ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
        )}
      >
        <div className="overflow-hidden">
          {sentTo ? (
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
