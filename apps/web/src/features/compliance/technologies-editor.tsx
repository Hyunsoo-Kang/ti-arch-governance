'use client'

import type { Schemas } from '@tig/api-client'
import { Cpu, FileCheck2, Hand, Loader2, Undo2, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useId, useState } from 'react'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { type CategoryOption, TechnologyCombobox } from '@/shared/ui/technology-combobox'

type Technology = Schemas['AssessmentTechnologyDto']
type Removed = Schemas['RemovedTechnologyDto']

const REASON_MIN = 5
const REASON_MAX = 500

const SOURCE = {
  adr: { icon: FileCheck2, tone: 'bg-st-accepted/12 text-st-accepted' },
  review: { icon: Cpu, tone: 'bg-st-review/12 text-st-review' },
  manual: { icon: Hand, tone: 'bg-surface-2 text-muted' },
} as const

/**
 * 사용 기술 편집기(T042, FR-019): 출처 배지(ADR·리뷰·직접)와 출처 인용, 공유 기술 목록에서 더하기,
 * 빼기는 사유(5~500자)를 받는다. 바꾸면 곧바로 저장하고 서버가 기준선 대조 항목을 다시 계산한다.
 */
export function TechnologiesEditor({
  technologies,
  removed,
  categories,
  disabled,
  onAdd,
  onRemove,
}: {
  technologies: Technology[]
  removed: Removed[]
  categories: CategoryOption[]
  disabled: boolean
  onAdd: (technologyId: string) => Promise<void>
  onRemove: (technologyId: string, reason: string) => Promise<void>
}) {
  const t = useTranslations('compliance.editor.technologies')
  const problem = useProblemMessage()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [removing, setRemoving] = useState<Technology | null>(null)

  const run = async (job: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await job()
      return true
    } catch (cause) {
      setError(problem(cause))
      return false
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="cmp-technologies" aria-busy={busy || undefined} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id="cmp-technologies" className="text-xl font-black tracking-tight text-brand">
          {t('title')}
        </h2>
        <span className="font-mono text-xs font-bold text-muted">{technologies.length}</span>
        {busy ? (
          <span role="status" className="inline-flex items-center gap-1 text-xs font-bold text-muted">
            <Loader2 aria-hidden className="size-3.5 animate-spin" />
            {t('saving')}
          </span>
        ) : null}
      </div>
      <p className="-mt-2 text-xs text-muted">{t('lead')}</p>

      {technologies.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {technologies.map((tech) => {
            const source = SOURCE[tech.source]
            const Icon = source.icon
            return (
              <li
                key={tech.id}
                className="m-roll-in inline-flex items-center gap-2 rounded-full border bg-surface py-1 pr-1 pl-1 text-xs"
              >
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-black',
                    source.tone,
                  )}
                  title={tech.from ? t('from', { citation: tech.from }) : undefined}
                >
                  <Icon aria-hidden className="size-3" />
                  {t(`source.${tech.source}`)}
                </span>
                <span className="font-bold text-foreground">{tech.name}</span>
                {tech.from ? <span className="font-mono text-[11px] text-muted">{tech.from}</span> : null}
                {disabled ? (
                  <span className="w-1.5" />
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={t('remove', { name: tech.name })}
                    onClick={() => setRemoving(tech)}
                    className="grid size-6 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-50"
                  >
                    <X aria-hidden className="size-3.5" />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-xs text-muted">{t('empty')}</p>
      )}

      {!disabled ? (
        <div className="max-w-md">
          <TechnologyCombobox
            key={technologies.length}
            value={null}
            categories={categories}
            disabled={busy}
            label={t('add')}
            onChange={(pick) => {
              if (technologies.some((x) => x.id === pick.id)) return
              void run(() => onAdd(pick.id))
            }}
          />
        </div>
      ) : null}

      {error ? <Alert tone="error">{error}</Alert> : null}

      {removed.length > 0 ? (
        <details className="group rounded-xl border border-dashed px-4 py-2 text-xs">
          <summary className="cursor-pointer py-1 font-bold text-muted select-none">
            {t('removed', { count: removed.length })}
          </summary>
          <ul className="mt-2 flex flex-col gap-2 pb-1">
            {removed.map((r) => (
              <li key={r.id} className="flex flex-wrap items-baseline gap-2">
                <Undo2 aria-hidden className="size-3 self-center text-muted" />
                <span className="font-bold text-muted line-through">{r.name}</span>
                <span className="text-foreground">{r.reason}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <RemoveDialog
        technology={removing}
        onClose={() => setRemoving(null)}
        onConfirm={async (reason) => {
          const tech = removing
          if (!tech) return
          if (await run(() => onRemove(tech.id, reason))) setRemoving(null)
        }}
      />
    </section>
  )
}

function RemoveDialog({
  technology,
  onClose,
  onConfirm,
}: {
  technology: Technology | null
  onClose: () => void
  onConfirm: (reason: string) => Promise<void>
}) {
  const t = useTranslations('compliance.editor.technologies')
  const id = useId()
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState(false)
  const length = reason.trim().length
  const valid = length >= REASON_MIN && length <= REASON_MAX
  return (
    <Dialog.Root
      open={technology !== null}
      onOpenChange={(next) => {
        if (!next) {
          setReason('')
          onClose()
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div>
            <Dialog.Title className="text-lg font-black text-brand">
              {t('removeTitle', { name: technology?.name ?? '' })}
            </Dialog.Title>
            <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
              {t('removeLead')}
            </Dialog.Description>
          </div>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (!valid || pending) return
              setPending(true)
              void onConfirm(reason.trim()).finally(() => {
                setPending(false)
                setReason('')
              })
            }}
          >
            <label htmlFor={id} className="flex flex-col gap-1.5 text-sm font-bold">
              {t('reason')}
              <textarea
                id={id}
                rows={3}
                required
                minLength={REASON_MIN}
                maxLength={REASON_MAX}
                value={reason}
                aria-describedby={`${id}-hint`}
                onChange={(event) => setReason(event.target.value)}
                className="w-full resize-y rounded-lg border bg-background px-3 py-2 text-[13px] font-normal outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
              />
            </label>
            <p
              id={`${id}-hint`}
              className={cn(
                '-mt-2 text-xs tabular-nums',
                length > 0 && !valid ? 'text-st-needs' : 'text-muted',
              )}
            >
              {t('reasonHint', { count: length, min: REASON_MIN, max: REASON_MAX })}
            </p>
            <div className="flex justify-end gap-2">
              <Dialog.Close asChild>
                <Button type="button" variant="outline">
                  {t('cancel')}
                </Button>
              </Dialog.Close>
              <Button type="submit" disabled={!valid || pending}>
                {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}
                {t('confirm')}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
