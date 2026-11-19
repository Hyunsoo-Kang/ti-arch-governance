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

export interface OrgOption {
  code: string
  name: string
  teams: { code: string; name: string }[]
}

interface SignupValues {
  email: string
  name: string
  phone: string
  orgUnitCode: string
  teamCode: string
  jobTitle: string
}

const KOREAN_MOBILE = /^(\+?82[\s-]?|0)1[016789][\s-]?\d{3,4}[\s-]?\d{4}$/

function schema(t: ReturnType<typeof useTranslations<'auth'>>) {
  return z.object({
    email: z
      .string()
      .trim()
      .min(1, t('required'))
      .pipe(z.email({ message: t('invalidEmail') }).max(254)),
    name: z
      .string()
      .trim()
      .min(1, t('required'))
      .max(50, t('tooLong', { max: 50 })),
    phone: z.string().trim().min(1, t('required')).regex(KOREAN_MOBILE, t('invalidPhone')),
    orgUnitCode: z.string().min(1, t('required')),
    teamCode: z.string().min(1, t('required')),
    jobTitle: z
      .string()
      .trim()
      .max(50, t('tooLong', { max: 50 })),
  })
}

function toRequest(values: SignupValues): SignupRequest {
  const jobTitle = values.jobTitle.trim()
  return {
    email: values.email.trim(),
    name: values.name.trim(),
    phone: values.phone.trim(),
    teamCode: values.teamCode,
    ...(jobTitle ? { jobTitle } : {}),
  }
}

export function SignupForm({ org, next }: { org: OrgOption[]; next: string }) {
  const t = useTranslations('auth')
  const router = useRouter()
  const message = useProblemMessage()
  const timer = useResendTimer()
  const [submitted, setSubmitted] = useState<{ request: SignupRequest; sentTo: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const form = useForm<SignupValues>({
    resolver: zodResolver(schema(t)),
    mode: 'onTouched',
    defaultValues: { email: '', name: '', phone: '', orgUnitCode: '', teamCode: '', jobTitle: '' },
  })
  const errors = form.formState.errors
  const orgUnitCode = form.watch('orgUnitCode')
  const teams = org.find((unit) => unit.code === orgUnitCode)?.teams ?? []

  async function send(request: SignupRequest) {
    setBusy(true)
    setError(null)
    try {
      const { sentTo } = await authApi.requestSignupCode(request)
      setSubmitted({ request, sentTo })
      timer.start()
    } catch (cause) {
      setError(message(cause))
    } finally {
      setBusy(false)
    }
  }

  async function verify(codes: Record<'email' | 'sms', string>) {
    if (!submitted) return
    setBusy(true)
    setError(null)
    try {
      await authApi.verifySignup(submitted.request.email, codes.email, codes.sms)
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
        fields={[
          {
            key: 'email',
            label: t('emailCodeLabel'),
            hint: t('emailCodeHint', { email: submitted.request.email }),
          },
          { key: 'sms', label: t('smsCodeLabel'), hint: t('smsCodeHint', { sentTo: submitted.sentTo }) },
        ]}
        busy={busy}
        error={error}
        resendIn={timer.remaining}
        onVerify={(codes) => void verify(codes)}
        onResend={() => void send(submitted.request)}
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
      onSubmit={(event) => void form.handleSubmit((values) => send(toRequest(values)))(event)}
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
      <SpringyInput
        label={t('phone')}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        hint={t('phoneHint')}
        error={errors.phone?.message}
        {...form.register('phone')}
      />
      <Controller
        control={form.control}
        name="orgUnitCode"
        render={({ field }) => (
          <SpringDropdown
            label={t('orgUnit')}
            placeholder={t('selectPlaceholder')}
            name={field.name}
            value={field.value || undefined}
            onChange={(value) => {
              field.onChange(value)
              form.setValue('teamCode', '')
            }}
            onBlur={field.onBlur}
            error={errors.orgUnitCode?.message}
            options={org.map((unit) => ({
              value: unit.code,
              label: unit.name,
              adornment: <FlapText text={unit.code} size="sm" animate={false} decorative />,
            }))}
          />
        )}
      />
      <Controller
        control={form.control}
        name="teamCode"
        render={({ field }) => (
          <SpringDropdown
            key={orgUnitCode}
            label={t('team')}
            placeholder={orgUnitCode ? t('selectPlaceholder') : t('teamNeedsOrgUnit')}
            name={field.name}
            value={field.value || undefined}
            onChange={field.onChange}
            onBlur={field.onBlur}
            error={errors.teamCode?.message}
            disabled={!orgUnitCode}
            options={teams.map((team) => ({
              value: team.code,
              label: team.name,
              adornment: <FlapText text={team.code} size="sm" animate={false} decorative />,
            }))}
          />
        )}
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
