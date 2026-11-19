'use client'

import { useTranslations } from 'next-intl'
import { type ClipboardEvent, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert, Field } from '@/shared/ui/field'

const CELLS = [0, 1, 2, 3, 4, 5] as const

export function CodeStep({
  email,
  busy,
  error,
  resendIn,
  onVerify,
  onResend,
  onChangeEmail,
}: {
  email: string
  busy: boolean
  error: string | null
  resendIn: number
  onVerify: (code: string) => void
  onResend: () => void
  onChangeEmail: () => void
}) {
  const t = useTranslations('auth')
  const [code, setCode] = useState('')
  const [touched, setTouched] = useState(false)
  const [focused, setFocused] = useState(false)
  const valid = /^\d{6}$/.test(code)

  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    const digits = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (digits.length === 6) {
      event.preventDefault()
      setCode(digits)
    }
  }

  return (
    <form
      className="m-wipe-right grid gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        setTouched(true)
        if (valid) onVerify(code)
      }}
    >
      <Field
        label={t('code')}
        hint={t('codeHint', { email })}
        error={touched && !valid ? t('invalidCode') : undefined}
      >
        {(props) => (
          <div className="relative">
            <div aria-hidden className="grid grid-cols-6 gap-2">
              {CELLS.map((i) => (
                <span
                  key={i}
                  className={cn(
                    'relative grid h-16 place-items-center rounded-lg bg-flap font-mono text-3xl font-bold text-flap-ink',
                    'after:absolute after:inset-x-0 after:top-1/2 after:h-0.5 after:bg-flap-line',
                    focused && i === Math.min(code.length, 5) && 'ring-3 ring-cyan/60',
                  )}
                >
                  <span key={code.charAt(i) || 'empty'} className={code.charAt(i) ? 'm-flap' : undefined}>
                    {code.charAt(i)}
                  </span>
                </span>
              ))}
            </div>
            <input
              {...props}
              name="code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              onPaste={onPaste}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              autoFocus
              className="absolute inset-0 size-full cursor-text rounded-lg bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent"
            />
          </div>
        )}
      </Field>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button type="submit" size="lg" disabled={busy}>
        {t('verify')}
      </Button>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <Button type="button" variant="link" size="sm" className="px-0" onClick={onChangeEmail}>
          {t('changeEmail')}
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={busy || resendIn > 0} onClick={onResend}>
          {resendIn > 0 ? t('resendIn', { seconds: resendIn }) : t('resend')}
        </Button>
      </div>
      <p className="rounded-lg bg-sky px-4 py-3 text-xs leading-relaxed text-muted">{t('notReceived')}</p>
    </form>
  )
}
