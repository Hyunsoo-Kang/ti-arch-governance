'use client'

import type { Schemas } from '@tig/api-client'
import { Link2, Plus, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { type ReactNode, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'

type Action = Schemas['ActionDto']
export type ActionMove = Schemas['ActionTransitionDto']['action']
type LinkItem = Schemas['CmpLinkDto']

const NOTE_MIN = 10
const NOTE_MAX = 2000
/** data-model ComplianceActionEvent.links 최대 */
const LINKS_MAX = 5
const URL_HINT = 'https://'
const isUrl = (url: string) => /^https?:\/\/\S+$/.test(url.trim())
const cleanLinks = (links: LinkItem[]): LinkItem[] =>
  links
    .filter((l) => isUrl(l.url))
    .map((l) => ({ name: l.name.trim() || l.url.trim().slice(0, 80), url: l.url.trim() }))

/**
 * 시정 조치 전이(006 FR-035): 조치함(조치 담당자, 조치 내용 10자 이상 + 증빙 링크), 종결(의견 선택),
 * 다시 열기(사유 10자 이상). 응답의 `actionsDone`으로 평가의 시정 완료를 알린다.
 */
export function ActionTransitionDialog({
  code,
  action,
  move,
  trigger,
  onDone,
}: {
  code: string
  action: Action
  move: ActionMove
  trigger: ReactNode
  onDone: (saved: Action) => void
}) {
  const t = useTranslations('compliance.actions.transition')
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [links, setLinks] = useState<LinkItem[]>([])
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const optional = move === 'close'
  const length = note.trim().length
  const badLink = links.some((l) => l.url.trim().length > 0 && !isUrl(l.url))
  const ready = (optional || length >= NOTE_MIN) && !badLink

  async function submit() {
    setState('loading')
    setError(null)
    try {
      const saved = await unwrap(
        api.POST('/api/v1/compliance/assessments/{code}/actions/{no}/transitions', {
          params: { path: { code, no: action.no } },
          body: {
            action: move,
            ...(note.trim() ? { note: note.trim() } : {}),
            ...(move === 'resolve' ? { links: cleanLinks(links) } : {}),
          },
        }),
      )
      setState('success')
      window.setTimeout(() => {
        setOpen(false)
        setState('idle')
        setNote('')
        setLinks([])
        onDone(saved)
      }, 450)
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  const update = (index: number, patch: Partial<LinkItem>) =>
    setLinks((prev) => prev.map((l, i) => (i === index ? { ...l, ...patch } : l)))
  const input =
    'h-9 min-w-0 rounded-lg border bg-background px-3 text-[13px] outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20'

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setError(null)
      }}
    >
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <Dialog.Title className="text-lg font-black text-brand">{t(`title.${move}`)}</Dialog.Title>
              <Dialog.Description className="mt-1 truncate text-sm text-muted">
                {`A-${action.no} · ${action.title}`}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('cancel')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          <label className="flex flex-col gap-1.5 text-sm font-bold">
            {t(`note.${move}`)}
            <textarea
              rows={4}
              maxLength={NOTE_MAX}
              value={note}
              aria-invalid={!optional && length > 0 && length < NOTE_MIN ? true : undefined}
              onChange={(event) => setNote(event.target.value)}
              className="w-full resize-y rounded-xl border bg-background px-3.5 py-2.5 text-sm leading-6 font-normal focus:border-primary focus:outline-none"
            />
            <span className="text-xs font-medium text-muted tabular-nums">
              {optional ? t('optional') : t('noteCount', { n: length, min: NOTE_MIN })}
            </span>
          </label>

          {move === 'resolve' ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-bold">{t('links')}</legend>
              {links.length > 0 ? (
                <ul className="flex flex-col gap-2">
                  {links.map((link, index) => {
                    const bad = link.url.trim().length > 0 && !isUrl(link.url)
                    return (
                      <li key={index} className="flex items-center gap-2">
                        <Link2 aria-hidden className="size-4 shrink-0 text-muted" />
                        <input
                          aria-label={t('linkName', { n: index + 1 })}
                          placeholder={t('linkNamePlaceholder')}
                          className={cn(input, 'w-28')}
                          value={link.name}
                          maxLength={80}
                          onChange={(event) => update(index, { name: event.target.value })}
                        />
                        <input
                          aria-label={t('linkUrl', { n: index + 1 })}
                          aria-invalid={bad || undefined}
                          placeholder={URL_HINT}
                          type="url"
                          className={cn(input, 'flex-1 font-mono', bad && 'border-danger')}
                          value={link.url}
                          maxLength={500}
                          onChange={(event) => update(index, { url: event.target.value })}
                        />
                        <button
                          type="button"
                          aria-label={t('removeLink', { n: index + 1 })}
                          onClick={() => setLinks((prev) => prev.filter((_, i) => i !== index))}
                          className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
                        >
                          <X aria-hidden className="size-4" />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              ) : null}
              {links.length < LINKS_MAX ? (
                <button
                  type="button"
                  onClick={() => setLinks((prev) => [...prev, { name: '', url: '' }])}
                  className="inline-flex w-fit items-center gap-1 rounded-full border border-dashed px-3 py-1 text-xs font-bold text-muted transition-colors hover:border-primary hover:text-brand"
                >
                  <Plus aria-hidden className="size-3.5" />
                  {t('addLink')}
                </button>
              ) : null}
              {badLink ? <span className="text-xs font-bold text-danger">{t('badLink')}</span> : null}
            </fieldset>
          ) : null}

          {error ? <Alert tone="error">{error}</Alert> : null}
          <LoadingButton
            type="button"
            state={state}
            successLabel={t(`submit.${move}`)}
            disabled={!ready}
            onClick={() => void submit()}
          >
            {t(`submit.${move}`)}
          </LoadingButton>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
