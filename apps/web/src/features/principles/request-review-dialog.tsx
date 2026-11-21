'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Check, Send, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'

type Version = Schemas['PrincipleVersionDto']

export function scopeCodes(version: Pick<Version, 'scope'>): string[] {
  return version.scope.kind === 'common' ? ['COMMON'] : (version.scope.codes ?? [])
}

export function ReviewerPicker({
  version,
  divisionNames,
  mode,
  exclude = [],
  onDone,
  trigger,
  beforeOpen,
}: {
  version: Version
  divisionNames: Record<string, string>
  mode: 'request' | 'add'
  exclude?: string[]
  onDone: (next: Version) => void
  trigger: React.ReactNode
  beforeOpen?: () => Promise<unknown>
}) {
  const t = useTranslations('principles.review.request')
  const tf = useTranslations('principles.editor.field')
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const path = { code: version.code, versionNo: version.versionNo }
  const candidates = useQuery({
    queryKey: ['reviewer-candidates', version.code, version.versionNo],
    enabled: open,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/principles/{code}/versions/{versionNo}/reviewer-candidates', { params: { path } }),
      ),
  })
  const list = (candidates.data ?? []).filter((c) => !exclude.includes(c.userId))
  const scope = scopeCodes(version)
  const existing = (version.reviewRequest?.reviewers ?? []).filter((r) => !r.removed)
  const covered = new Set([
    ...existing.flatMap((r) => r.divisionCodes),
    ...list.filter((c) => picked.includes(c.userId)).flatMap((c) => c.divisionCodes),
  ])
  const missing = scope.filter((d) => !covered.has(d))
  const nameOf = (code: string) => (code === 'COMMON' ? t('common') : (divisionNames[code] ?? code))

  async function submit() {
    setState('loading')
    setError(null)
    try {
      const next =
        mode === 'request'
          ? await unwrap(
              api.POST('/api/v1/principles/{code}/versions/{versionNo}/review-request', {
                params: { path },
                body: { reviewerIds: picked },
              }),
            )
          : await unwrap(
              api.POST('/api/v1/principles/{code}/versions/{versionNo}/review-request/reviewers', {
                params: { path },
                body: { userIds: picked },
              }),
            )
      setState('success')
      onDone(next)
      window.setTimeout(() => {
        setOpen(false)
        setState('idle')
        setPicked([])
      }, 700)
    } catch (cause) {
      setState('idle')
      const fields = cause instanceof ApiError ? (cause.problem?.errors ?? []).map((e) => e.field) : []
      const content = fields.filter((f) => ['name', 'statement', 'rationale', 'implications'].includes(f))
      setError(
        content.length > 0
          ? t('incomplete', {
              fields: content.map((f) => (f === 'name' ? t('nameField') : tf(`${f}.label`))).join(', '),
            })
          : problem(cause),
      )
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setOpen(false)
          setError(null)
          return
        }
        void (beforeOpen?.() ?? Promise.resolve()).then(() => setOpen(true))
      }}
    >
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[85dvh] w-[calc(100%-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-5 rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-black text-brand">
                {mode === 'request' ? t('title') : t('addTitle')}
              </Dialog.Title>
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

          <div className="flex flex-wrap gap-1.5" aria-label={t('coverage')}>
            {scope.map((d) => (
              <span
                key={d}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold',
                  covered.has(d) ? 'bg-st-accepted/12 text-st-accepted' : 'bg-st-needs/14 text-st-needs',
                )}
              >
                {covered.has(d) ? <Check aria-hidden className="size-3" /> : null}
                {nameOf(d)}
              </span>
            ))}
          </div>

          <div className="min-h-0 overflow-y-auto">
            {candidates.isPending ? (
              <p className="text-sm text-muted">{t('loading')}</p>
            ) : list.length === 0 ? (
              <Alert tone="error">{t('none')}</Alert>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {list.map((c) => {
                  const on = picked.includes(c.userId)
                  return (
                    <li key={c.userId}>
                      <label
                        className={cn(
                          'flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors',
                          on ? 'border-primary bg-primary/6' : 'bg-background hover:bg-surface-2',
                        )}
                      >
                        <input
                          type="checkbox"
                          className="size-4 accent-[var(--primary)]"
                          checked={on}
                          onChange={() =>
                            setPicked((p) => (on ? p.filter((id) => id !== c.userId) : [...p, c.userId]))
                          }
                        />
                        <span className="min-w-0 flex-1 font-bold">{c.name}</span>
                        <span className="text-xs text-muted">{c.divisionCodes.map(nameOf).join(' · ')}</span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {missing.length > 0 && picked.length > 0 ? (
            <p role="status" className="text-xs text-st-needs">
              {t('missing', { divisions: missing.map(nameOf).join(', ') })}
            </p>
          ) : null}
          {error ? <Alert tone="error">{error}</Alert> : null}
          <LoadingButton
            type="button"
            state={state}
            successLabel={mode === 'request' ? t('sent') : t('added')}
            disabled={picked.length === 0 || missing.length > 0}
            onClick={() => void submit()}
          >
            <Send aria-hidden className="size-4" />
            {mode === 'request'
              ? t('submit', { count: picked.length })
              : t('addSubmit', { count: picked.length })}
          </LoadingButton>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
