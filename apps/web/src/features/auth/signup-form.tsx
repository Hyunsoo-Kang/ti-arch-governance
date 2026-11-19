'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { FlapText } from '@/shared/ui/flap'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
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
    <form
      key="details"
      className="m-wipe-right grid gap-5"
      noValidate
      onSubmit={(event) => void form.handleSubmit(send)(event)}
    >
      <SpringyInput
        label={t('email')}
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...form.register('email')}
      />
      <SpringyInput
        label={t('name')}
        autoComplete="name"
        error={errors.name?.message}
        {...form.register('name')}
      />
      <Controller
        control={form.control}
        name="divisionCode"
        render={({ field }) => (
          <SpringDropdown
            label={t('division')}
            placeholder={t('divisionPlaceholder')}
            name={field.name}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            error={errors.divisionCode?.message}
            options={divisions.map((d) => ({
              value: d.code,
              label: d.name,
              adornment: <FlapText text={d.code === 'COMMON' ? 'ALL' : d.code} size="sm" animate={false} />,
            }))}
          />
        )}
      />
      <SpringyInput
        label={t('department')}
        autoComplete="organization-title"
        error={errors.department?.message}
        {...form.register('department')}
      />
      <SpringyInput
        label={t('jobTitle')}
        hint={t('jobTitleHint')}
        error={errors.jobTitle?.message}
        {...form.register('jobTitle')}
      />
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button type="submit" size="lg" disabled={busy}>
        {t('sendCode')}
      </Button>
    </form>
  )
}
