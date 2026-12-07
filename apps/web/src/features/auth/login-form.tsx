'use client'

import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert } from '@/shared/ui/field'
import { LoadingButton } from '@/shared/ui/motion/loading-button'
import { OtpCode } from '@/shared/ui/motion/otp-code'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { formatWait, WordRoll } from '@/shared/ui/motion/word-roll'
import { Button } from '@/shared/ui/button'
import { authApi } from './api'
import { consumeSessionExpired } from './use-session-expiry'
import { EnteringPanel } from './entering-panel'
import { useEnterApp } from './use-enter-app'
import { useVerification } from './use-verification'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function LoginForm({ next }: { next: string }) {
  const t = useTranslations('auth')
  const app = useEnterApp(next)
  const [email, setEmail] = useState('')
  const [fieldError, setFieldError] = useState<string | undefined>()
  const [expired, setExpired] = useState(false)
  const emailRef = useRef(email)
  emailRef.current = email

  const verifyLogin = useCallback(
    async (code: string) => {
      await authApi.verifyLogin(emailRef.current.trim(), code)
      app.enter()
    },
    [app],
  )
  const login = useVerification(verifyLogin)

  useEffect(() => setExpired(consumeSessionExpired()), [])

  async function send() {
    const value = email.trim()
    if (!EMAIL.test(value)) {
      setFieldError(value ? t('invalidEmail') : t('required'))
      return
    }
    setFieldError(undefined)
    const failure = await login.send(
      () => authApi.requestLoginCode(value),
      () => setFieldError((current) => (current === failure ? undefined : current)),
    )
    if (failure) setFieldError(failure)
    else app.prepare()
  }

  const sent = login.sentTo !== null && login.sendState !== 'success'

  if (app.entering) return <EnteringPanel title={t('enteredLogin')} />

  return (
    <form
      className="m-wipe-right grid gap-5"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (!sent) void send()
      }}
    >
      {expired ? <Alert>{t('sessionExpired')}</Alert> : null}
      <SpringyInput
        label={t('email')}
        name="email"
        type="email"
        autoComplete="email"
        value={email}
        error={fieldError}
        readOnly={sent}
        onChange={(e) => setEmail(e.target.value)}
      />
      {sent ? (
        <div className="m-row-expand grid gap-3">
          <OtpCode
            label={login.channel === 'email' ? t('emailOtpLabel') : t('smsOtpLabel')}
            hint={
              login.channel === 'email'
                ? t('emailOtpHint', { email: login.sentTo ?? '' })
                : t('smsOtpHint', { sentTo: login.sentTo ?? '' })
            }
            error={login.error}
            value={login.code}
            status={login.status}
            verifiedLabel={t('loginDone')}
            onChange={login.input}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <Button
              type="button"
              variant="link"
              size="sm"
              className="px-0"
              onClick={() => {
                login.reset()
                setFieldError(undefined)
              }}
            >
              {t('changeEmail')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={login.resendIn > 0 || login.status === 'verified'}
              onClick={() => void send()}
            >
              {login.resendIn > 0 ? <WordRoll text={formatWait(login.resendIn)} /> : t('resend')}
            </Button>
          </div>
          <p className="rounded-lg bg-sky px-4 py-3 text-xs leading-relaxed text-muted">{t('notReceived')}</p>
        </div>
      ) : (
        <LoadingButton
          type="submit"
          state={login.sendState}
          successLabel={t('sent')}
          disabled={login.resendIn > 0}
        >
          {login.resendIn > 0 ? (
            <>
              <WordRoll text={formatWait(login.resendIn)} />
              {t('retryLater')}
            </>
          ) : (
            t('sendCode')
          )}
        </LoadingButton>
      )}
    </form>
  )
}
