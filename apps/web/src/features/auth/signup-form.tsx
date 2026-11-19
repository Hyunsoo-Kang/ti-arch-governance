'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/shared/ui/button'
import { Alert, Field, Input, Select } from '@/shared/ui/field'
import { authApi, type SignupRequest } from './api'
import { CodeStep } from './code-step'
import { useProblemMessage } from './use-problem-message'
import { useResendTimer } from './use-resend-timer'

export interface DivisionOption {
  code: SignupRequest['divisionCode']
  name: string
}

function schema(t: ReturnType<typeof useTranslations<'auth'>>) {
  const text = (max: number) => z.string().trim().min(1, t('required')).max(max, t('tooLong', { max }))
  return z.object({
    email: z
      .string()
      .trim()
      .min(1, t('required'))
      .pipe(z.email({ message: t('invalidEmail') }).max(254)),
    name: text(50),
    divisionCode: z.enum(['COMMON', 'FIN', 'AIR', 'LOG', 'MOB'], { message: t('required') }),
    department: text(100),
    jobTitle: text(50),
  })
}

export function SignupForm({ divisions, next }: { divisions: DivisionOption[]; next: string }) {
  const t = useTranslations('auth')
  const router = useRouter()
  const message = useProblemMessage()
  const timer = useResendTimer()
  const [submitted, setSubmitted] = useState<SignupRequest | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const form = useForm<SignupRequest>({ resolver: zodResolver(schema(t)), mode: 'onTouched' })
  const errors = form.formState.errors

  async function send(values: SignupRequest) {
    setBusy(true)
    setError(null)
    try {
      await authApi.requestSignupCode(values)
      setSubmitted(values)
      timer.start()
    } catch (cause) {
      setError(message(cause))
    } finally {
      setBusy(false)
    }
  }

  async function verify(code: string) {
    if (!submitted) return
    setBusy(true)
    setError(null)
    try {
      await authApi.verifySignup(submitted.email, code)
      router.replace(next)
      router.refresh()
    } catch (cause) {
      setError(message(cause))
      setBusy(false)
    }
  }

  if (submitted) {
    return (
      <CodeStep
        email={submitted.email}
        busy={busy}
        error={error}
        resendIn={timer.remaining}
        onVerify={(code) => void verify(code)}
        onResend={() => void send(submitted)}
        onChangeEmail={() => {
          setSubmitted(null)
          setError(null)
        }}
      />
    )
  }

  return (
    <form className="grid gap-4" noValidate onSubmit={(event) => void form.handleSubmit(send)(event)}>
      <Field label={t('email')} error={errors.email?.message}>
        {(p) => <Input {...p} {...form.register('email')} type="email" autoComplete="email" />}
      </Field>
      <Field label={t('name')} error={errors.name?.message}>
        {(p) => <Input {...p} {...form.register('name')} autoComplete="name" />}
      </Field>
      <Field label={t('division')} error={errors.divisionCode?.message}>
        {(p) => (
          <Select {...p} {...form.register('divisionCode')} defaultValue="">
            <option value="" disabled>
              {t('divisionPlaceholder')}
            </option>
            {divisions.map((d) => (
              <option key={d.code} value={d.code}>
                {d.name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label={t('department')} error={errors.department?.message}>
        {(p) => <Input {...p} {...form.register('department')} autoComplete="organization-title" />}
      </Field>
      <Field label={t('jobTitle')} hint={t('jobTitleHint')} error={errors.jobTitle?.message}>
        {(p) => <Input {...p} {...form.register('jobTitle')} />}
      </Field>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button type="submit" size="lg" disabled={busy}>
        {t('sendCode')}
      </Button>
    </form>
  )
}
