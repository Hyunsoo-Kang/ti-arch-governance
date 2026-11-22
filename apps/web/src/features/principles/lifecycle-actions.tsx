'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Archive, FilePlus2, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { HoldButton } from '@/shared/ui/motion/hold-button'
import { SpringyInput } from '@/shared/ui/motion/springy-input'

type Version = Schemas['PrincipleVersionDto']
const REASON_MIN = 10

export function ReviseButton({ code, className }: { code: string; className?: string }) {
  const t = useTranslations('principles.lifecycle')
  const problem = useProblemMessage()
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={className}
        disabled={busy}
        onClick={() => {
          setBusy(true)
          void unwrap(api.POST('/api/v1/principles/{code}/revisions', { params: { path: { code } } }))
            .then((draft) => router.push(`/principles/${code}/edit?v=${draft.versionNo}`))
            .catch((cause: unknown) => {
              setError(problem(cause))
              setBusy(false)
            })
        }}
      >
        <FilePlus2 aria-hidden className="size-4" />
        {t('revise')}
      </Button>
      {error ? <Alert tone="error">{error}</Alert> : null}
    </>
  )
}

export function DeprecateDialog({ version, approved }: { version: Version; approved: boolean }) {
  const t = useTranslations('principles.lifecycle')
  const problem = useProblemMessage()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [replacement, setReplacement] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [reviewers, setReviewers] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const term = q.trim()
  const path = { code: version.code, versionNo: version.versionNo }
  const options = useQuery({
    queryKey: ['deprecate-replacement', term],
    enabled: open && term.length > 0,
    queryFn: () =>
      unwrap(api.GET('/api/v1/principles', { params: { query: { q: term, status: 'approved', limit: 8 } } })),
  })
  const candidates = useQuery({
    queryKey: ['reviewer-candidates', version.code, version.versionNo],
    enabled: open && approved,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/principles/{code}/versions/{versionNo}/reviewer-candidates', { params: { path } }),
      ),
  })
  const ready = reason.trim().length >= REASON_MIN && (!approved || reviewers.length > 0)

  async function submit() {
    setError(null)
    try {
      await unwrap(
        api.POST('/api/v1/principles/{code}/deprecation-request', {
          params: { path: { code: version.code } },
          body: {
            reason: reason.trim(),
            ...(replacement ? { replacementCode: replacement } : {}),
            ...(approved ? { reviewerIds: reviewers } : {}),
          },
        }),
      )
      setOpen(false)
      router.refresh()
    } catch (cause) {
      setError(problem(cause))
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button type="button" variant="ghost" size="sm" className="text-st-rejected hover:bg-st-rejected/8">
          <Archive aria-hidden className="size-4" />
          {approved ? t('deprecateRequest') : t('discard')}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[85dvh] w-[calc(100%-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-black text-brand">
                {approved ? t('deprecateTitle') : t('discardTitle')}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
                {approved ? t('deprecateLead') : t('discardLead')}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('close')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          <label className="flex flex-col gap-1.5 text-sm font-bold">
            {t('reason')}
            <textarea
              rows={3}
              maxLength={2000}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="w-full resize-y rounded-xl border bg-background px-3.5 py-2.5 text-sm font-normal leading-6 focus:border-primary focus:outline-none"
            />
            <span className="text-xs font-normal text-muted">{t('reasonHint', { min: REASON_MIN })}</span>
          </label>
          {approved ? (
            <>
              <div className="flex flex-col gap-2">
                <p className="text-sm font-bold">{t('replacement')}</p>
                {replacement ? (
                  <span className="inline-flex items-center gap-2 self-start rounded-full border bg-background py-1 pr-1 pl-3 font-mono text-xs font-bold">
                    {replacement}
                    <button
                      type="button"
                      aria-label={t('clearReplacement')}
                      onClick={() => setReplacement(null)}
                      className="grid size-6 place-items-center rounded-full hover:bg-surface-2"
                    >
                      <X aria-hidden className="size-3.5" />
                    </button>
                  </span>
                ) : (
                  <>
                    <SpringyInput
                      size="sm"
                      label={t('replacementSearch')}
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                    />
                    <ul className="flex flex-col">
                      {(options.data?.items ?? [])
                        .filter((item) => item.code !== version.code)
                        .map((item) => (
                          <li key={item.code}>
                            <button
                              type="button"
                              onClick={() => setReplacement(item.code)}
                              className="flex w-full gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface-2"
                            >
                              <span className="font-mono text-xs font-bold">{item.code}</span>
                              <span className="truncate">{item.name}</span>
                            </button>
                          </li>
                        ))}
                    </ul>
                  </>
                )}
              </div>
              <fieldset className="flex flex-col gap-1.5">
                <legend className="text-sm font-bold">{t('reviewers')}</legend>
                {(candidates.data ?? []).map((c) => {
                  const on = reviewers.includes(c.userId)
                  return (
                    <label
                      key={c.userId}
                      className={cn(
                        'flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm',
                        on ? 'border-primary bg-primary/6' : 'bg-background',
                      )}
                    >
                      <input
                        type="checkbox"
                        className="size-4 accent-[var(--primary)]"
                        checked={on}
                        onChange={() =>
                          setReviewers((r) => (on ? r.filter((id) => id !== c.userId) : [...r, c.userId]))
                        }
                      />
                      {c.name}
                    </label>
                  )
                })}
              </fieldset>
            </>
          ) : null}
          {error ? <Alert tone="error">{error}</Alert> : null}
          {ready ? (
            <HoldButton
              label={approved ? t('holdRequest') : t('holdDiscard')}
              doneLabel={t('done')}
              onConfirm={() => void submit()}
              className="self-stretch"
            >
              {approved ? t('holdRequest') : t('holdDiscard')}
            </HoldButton>
          ) : (
            <p className="text-xs text-muted">{approved ? t('needMore') : t('needReason')}</p>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
