'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { Alert } from '@/shared/ui/field'
import { FlapText } from '@/shared/ui/flap'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { authApi } from './api'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { EnteringPanel } from './entering-panel'
import { useEnterApp } from './use-enter-app'
import { useVerification } from './use-verification'
import { VerifiedField } from './verified-field'

export interface OrgOption {
  code: string
  name: string
  teams: { code: string; name: string }[]
}

interface SignupValues {
  email: string
  phone: string
  name: string
  orgUnitCode: string
  teamCode: string
  jobTitle: string
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const KOREAN_MOBILE = /^(\+?82[\s-]?|0)1[016789][\s-]?\d{3,4}[\s-]?\d{4}$/

function schema(t: ReturnType<typeof useTranslations<'auth'>>) {
  return z.object({
    email: z.string().trim().min(1, t('required')).regex(EMAIL, t('invalidEmail')).max(254),
    phone: z.string().trim().min(1, t('required')).regex(KOREAN_MOBILE, t('invalidPhone')),
    name: z
      .string()
      .trim()
      .min(1, t('required'))
      .max(50, t('tooLong', { max: 50 })),
    orgUnitCode: z.string().min(1, t('required')),
    teamCode: z.string().min(1, t('required')),
    jobTitle: z
      .string()
      .trim()
      .max(50, t('tooLong', { max: 50 })),
  })
}

export function SignupForm({ org, next }: { org: OrgOption[]; next: string }) {
  const t = useTranslations('auth')
  const app = useEnterApp(next)
  const message = useProblemMessage()
  const [submitState, setSubmitState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const form = useForm<SignupValues>({
    resolver: zodResolver(schema(t)),
    mode: 'onTouched',
    defaultValues: { email: '', phone: '', name: '', orgUnitCode: '', teamCode: '', jobTitle: '' },
  })
  const errors = form.formState.errors
  const email = form.watch('email').trim()
  const phone = form.watch('phone').trim()
  const orgUnitCode = form.watch('orgUnitCode')
  const teams = org.find((unit) => unit.code === orgUnitCode)?.teams ?? []

  const emailRef = useRef(email)
  emailRef.current = email
  const checkEmail = useCallback((code: string) => authApi.signupCheck(emailRef.current, 'email', code), [])
  const checkSms = useCallback((code: string) => authApi.signupCheck(emailRef.current, 'sms', code), [])
  const emailVerification = useVerification(checkEmail)
  const smsVerification = useVerification(checkSms)

  const sentEmail = useRef<string | null>(null)
  const sentPhone = useRef<string | null>(null)
  const { reset: resetEmail } = emailVerification
  const { reset: resetSms } = smsVerification
  useEffect(() => {
    if (sentEmail.current !== null && sentEmail.current !== email) {
      sentEmail.current = null
      sentPhone.current = null
      resetEmail()
      resetSms()
    }
  }, [email, resetEmail, resetSms])
  useEffect(() => {
    if (sentPhone.current !== null && sentPhone.current !== phone) {
      sentPhone.current = null
      resetSms()
    }
  }, [phone, resetSms])

  function clearIfStill(field: 'email' | 'phone', message: string | null) {
    if (message && form.getFieldState(field).error?.message === message) form.clearErrors(field)
  }

  async function sendEmail() {
    const failure = await emailVerification.send(
      () => authApi.signupEmailCode(email),
      () => clearIfStill('email', failure),
    )
    if (failure) form.setError('email', { message: failure })
    else sentEmail.current = email
  }

  async function sendSms() {
    if (!EMAIL.test(email)) {
      form.setError('email', { message: t('invalidEmail') })
      return
    }
    const failure = await smsVerification.send(
      () => authApi.signupSmsCode(email, phone),
      () => clearIfStill('phone', failure),
    )
    if (failure) form.setError('phone', { message: failure })
    else {
      sentEmail.current ??= email
      sentPhone.current = phone
    }
  }

  async function submit(values: SignupValues) {
    if (emailVerification.status !== 'verified' || smsVerification.status !== 'verified') {
      setError(t('needVerification'))
      return
    }
    setError(null)
    setSubmitState('loading')
    try {
      const jobTitle = values.jobTitle.trim()
      await authApi.verifySignup({
        email: values.email.trim(),
        emailCode: emailVerification.code,
        smsCode: smsVerification.code,
        name: values.name.trim(),
        teamCode: values.teamCode,
        ...(jobTitle ? { jobTitle } : {}),
      })
      setSubmitState('success')
      app.enter()
    } catch (cause) {
      setSubmitState('idle')
      setError(message(cause))
    }
  }

  if (app.entering) return <EnteringPanel title={t('enteredSignup')} />

  return (
    <form
      className="m-wipe-right grid gap-4"
      noValidate
      onSubmit={(event) => void form.handleSubmit(submit)(event)}
    >
      <VerifiedField
        verifiedLabel={t('emailVerified')}
        input={(trailing) => (
          <SpringyInput
            trailing={trailing}
            label={t('email')}
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            readOnly={emailVerification.status === 'verified'}
            {...form.register('email')}
          />
        )}
        canSend={EMAIL.test(email)}
        sendLabel={t('sendEmailCode')}
        sendState={emailVerification.sendState}
        resendIn={emailVerification.resendIn}
        sentTo={emailVerification.sentTo}
        otpLabel={t('emailOtpLabel')}
        otpHint={t('emailOtpHint', { email: emailVerification.sentTo ?? email })}
        code={emailVerification.code}
        status={emailVerification.status}
        error={emailVerification.error}
        onSend={() => void sendEmail()}
        onCode={emailVerification.input}
      />
      <VerifiedField
        verifiedLabel={t('phoneVerified')}
        input={(trailing) => (
          <SpringyInput
            trailing={trailing}
            label={t('phone')}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            error={errors.phone?.message}
            readOnly={smsVerification.status === 'verified'}
            {...form.register('phone')}
          />
        )}
        canSend={KOREAN_MOBILE.test(phone)}
        sendLabel={t('sendSmsCode')}
        sendState={smsVerification.sendState}
        resendIn={smsVerification.resendIn}
        sentTo={smsVerification.sentTo}
        otpLabel={t('smsOtpLabel')}
        otpHint={
          smsVerification.simulated
            ? t('smsSimulatedHint')
            : t('smsOtpHint', { sentTo: smsVerification.sentTo ?? '' })
        }
        code={smsVerification.code}
        status={smsVerification.status}
        error={smsVerification.error}
        onSend={() => void sendSms()}
        onCode={smsVerification.input}
      />
      <div className="grid grid-cols-2 items-start gap-3">
        <SpringyInput
          label={t('name')}
          autoComplete="name"
          error={errors.name?.message}
          {...form.register('name')}
        />
        <SpringyInput
          label={t('jobTitle')}
          hint={t('jobTitleHint')}
          error={errors.jobTitle?.message}
          {...form.register('jobTitle')}
        />
      </div>
      <div className="grid grid-cols-2 items-start gap-3">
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
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <LoadingButton type="submit" state={submitState} successLabel={t('signupDone')}>
        {t('signupSubmit')}
      </LoadingButton>
    </form>
  )
}
