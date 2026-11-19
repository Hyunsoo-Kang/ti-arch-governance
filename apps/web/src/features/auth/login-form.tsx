'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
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
  const [sent, setSent] = useState<{ email: string; sentTo: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [fieldError, setFieldError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const [expired, setExpired] = useState(false)

  useEffect(() => setExpired(consumeSessionExpired()), [])

  async function send(target: string) {
    setBusy(true)
    setError(null)
    try {
      const { sentTo } = await authApi.requestLoginCode(target)
      setSent({ email: target, sentTo })
      timer.start()
    } catch (cause) {
      setError(message(cause))
    } finally {
      setBusy(false)
    }
  }

  async function verify(code: string) {
    if (!sent) return
    setBusy(true)
    setError(null)
    try {
      await authApi.verifyLogin(sent.email, code)
      router.replace(next)
      router.refresh()
    } catch (cause) {
      setError(message(cause))
      setBusy(false)
    }
  }

  if (sent) {
    return (
      <CodeStep
        fields={[{ key: 'sms', label: t('smsCodeLabel'), hint: t('smsCodeHint', { sentTo: sent.sentTo }) }]}
        busy={busy}
        error={error}
        resendIn={timer.remaining}
        onVerify={(codes) => void verify(codes.sms)}
        onResend={() => void send(sent.email)}
        onChangeEmail={() => {
          setSent(null)
          setError(null)
        }}
      />
    )
  }

  return (
    <form
      key="email"
      className="m-wipe-right grid gap-5"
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
      <SpringyInput
        label={t('email')}
        name="email"
        type="email"
        autoComplete="email"
        value={email}
        error={fieldError}
        onChange={(e) => setEmail(e.target.value)}
      />
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button type="submit" size="lg" disabled={busy}>
        {t('sendCode')}
      </Button>
    </form>
  )
}
