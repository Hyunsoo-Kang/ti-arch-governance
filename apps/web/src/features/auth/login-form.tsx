'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { Button } from '@/shared/ui/button'
import { Alert, Field, Input } from '@/shared/ui/field'
import { authApi } from './api'
import { CodeStep } from './code-step'
import { consumeSessionExpired } from './use-session-expiry'
import { useProblemMessage } from './use-problem-message'
import { useResendTimer } from './use-resend-timer'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function LoginForm({ next }: { next: string }) {
  const t = useTranslations('auth')
  const router = useRouter()
  const message = useProblemMessage()
  const timer = useResendTimer()
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [fieldError, setFieldError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const [expired, setExpired] = useState(false)

  useEffect(() => setExpired(consumeSessionExpired()), [])

  async function send(target: string) {
    setBusy(true)
    setError(null)
    try {
      await authApi.requestLoginCode(target)
      setSentTo(target)
      timer.start()
    } catch (cause) {
      setError(message(cause))
    } finally {
      setBusy(false)
    }
  }

  async function verify(code: string) {
    if (!sentTo) return
    setBusy(true)
    setError(null)
    try {
      await authApi.verifyLogin(sentTo, code)
      router.replace(next)
      router.refresh()
    } catch (cause) {
      setError(message(cause))
      setBusy(false)
    }
  }

  if (sentTo) {
    return (
      <CodeStep
        email={sentTo}
        busy={busy}
        error={error}
        resendIn={timer.remaining}
        onVerify={(code) => void verify(code)}
        onResend={() => void send(sentTo)}
        onChangeEmail={() => {
          setSentTo(null)
          setError(null)
        }}
      />
    )
  }

  return (
    <form
      className="grid gap-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        const value = email.trim()
        if (!EMAIL.test(value)) {
          setFieldError(value ? t('invalidEmail') : t('required'))
          return
        }
        setFieldError(undefined)
        void send(value)
      }}
    >
      {expired ? <Alert>{t('sessionExpired')}</Alert> : null}
      <Field label={t('email')} error={fieldError}>
        {(p) => (
          <Input
            {...p}
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        )}
      </Field>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button type="submit" size="lg" disabled={busy}>
        {t('sendCode')}
      </Button>
    </form>
  )
}
