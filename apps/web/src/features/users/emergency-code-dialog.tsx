'use client'

import { Check, Copy, KeyRound, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { ApiError } from '@/shared/lib/api/problem'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { usersApi } from './api'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

interface Issued {
  code: string
  expiresAt: string
  purpose: 'signup' | 'login'
}

export function EmergencyCodeDialog() {
  const t = useTranslations('emergency')
  const tp = useTranslations('problem')
  const message = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | undefined>()
  const [issued, setIssued] = useState<Issued | null>(null)
  const [copied, setCopied] = useState(false)

  function reset() {
    setEmail('')
    setError(undefined)
    setIssued(null)
    setCopied(false)
    setState('idle')
  }

  async function issue() {
    const value = email.trim()
    if (!EMAIL.test(value)) {
      setError(tp('validation'))
      return
    }
    setError(undefined)
    setState('loading')
    try {
      setIssued(await usersApi.issueEmergencyCode(value))
      setState('idle')
    } catch (cause) {
      setState('idle')
      setError(
        cause instanceof ApiError && cause.code === 'no-active-challenge' ? t('noChallenge') : message(cause),
      )
    }
  }

  const until = issued
    ? new Date(issued.expiresAt).toLocaleTimeString('ko-KR', {
        timeZone: 'Asia/Seoul',
        hour: '2-digit',
        minute: '2-digit',
      })
    : ''

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) reset()
      }}
    >
      <Dialog.Trigger asChild>
        <Button
          variant="outline"
          className="rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20"
        >
          <KeyRound aria-hidden className="size-4" />
          {t('open')}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 grid w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-5 rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-black text-brand">{t('title')}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
                {t('lead')}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('close')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>

          {issued ? (
            <div className="grid gap-4">
              <div className="rounded-xl bg-navy px-5 py-4 text-white">
                <p className="text-xs font-bold tracking-[0.2em] text-cyan">{t('code')}</p>
                <div className="mt-1 flex items-center justify-between gap-3">
                  <output aria-live="polite" className="font-mono text-3xl font-black tracking-[0.3em]">
                    {issued.code}
                  </output>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-white/40 bg-transparent text-white hover:bg-white/10"
                    onClick={() => {
                      void navigator.clipboard.writeText(issued.code).then(() => setCopied(true))
                    }}
                  >
                    {copied ? (
                      <Check aria-hidden className="size-3.5" />
                    ) : (
                      <Copy aria-hidden className="size-3.5" />
                    )}
                    {copied ? t('copied') : t('copy')}
                  </Button>
                </div>
                <p className="mt-2 text-xs text-[#C2D5E8]">
                  {t('expires', { time: until, purpose: t(`purpose.${issued.purpose}`) })}
                </p>
              </div>
              <Alert>
                <strong className="block">{t('verify')}</strong>
                {t('once')}
              </Alert>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={reset}>
                  {t('again')}
                </Button>
                <Dialog.Close asChild>
                  <Button>{t('close')}</Button>
                </Dialog.Close>
              </div>
            </div>
          ) : (
            <form
              className="grid gap-4"
              noValidate
              onSubmit={(event) => {
                event.preventDefault()
                void issue()
              }}
            >
              <SpringyInput
                label={t('email')}
                name="email"
                type="email"
                autoComplete="off"
                value={email}
                error={error}
                onChange={(event) => {
                  setEmail(event.target.value)
                  setError(undefined)
                }}
              />
              <LoadingButton type="submit" state={state} successLabel={t('issued')}>
                {t('issue')}
              </LoadingButton>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
