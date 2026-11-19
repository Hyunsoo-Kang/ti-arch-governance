'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { OtpField } from './otp-field'

export interface CodeFieldSpec<K extends string> {
  key: K
  label: string
  hint: string
}

export function CodeStep<K extends string>({
  fields,
  busy,
  error,
  resendIn,
  onVerify,
  onResend,
  onChangeEmail,
}: {
  fields: readonly CodeFieldSpec<K>[]
  busy: boolean
  error: string | null
  resendIn: number
  onVerify: (codes: Record<K, string>) => void
  onResend: () => void
  onChangeEmail: () => void
}) {
  const t = useTranslations('auth')
  const [codes, setCodes] = useState<Record<string, string>>({})
  const [touched, setTouched] = useState(false)
  const valueOf = (key: K) => codes[key] ?? ''
  const allValid = fields.every((f) => /^\d{6}$/.test(valueOf(f.key)))

  return (
    <form
      className="m-wipe-right grid gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        setTouched(true)
        if (allValid)
          onVerify(Object.fromEntries(fields.map((f) => [f.key, valueOf(f.key)])) as Record<K, string>)
      }}
    >
      {fields.map((field, index) => (
        <OtpField
          key={field.key}
          name={field.key}
          label={field.label}
          hint={field.hint}
          value={valueOf(field.key)}
          onChange={(value) => setCodes((current) => ({ ...current, [field.key]: value }))}
          error={touched && !/^\d{6}$/.test(valueOf(field.key)) ? t('invalidCode') : undefined}
          autoFocus={index === 0}
        />
      ))}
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
