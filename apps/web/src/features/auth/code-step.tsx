'use client'

import { useTranslations } from 'next-intl'
import { type ClipboardEvent, useState } from 'react'
import { Alert, Field, Input } from '@/shared/ui/field'
import { Button } from '@/shared/ui/button'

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
      className="grid gap-4"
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
          <Input
            {...props}
            name="code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            onPaste={onPaste}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            className="text-center text-lg tracking-[0.5em]"
          />
        )}
      </Field>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button type="submit" disabled={busy}>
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
      <p className="text-xs text-muted">{t('notReceived')}</p>
    </form>
  )
}
