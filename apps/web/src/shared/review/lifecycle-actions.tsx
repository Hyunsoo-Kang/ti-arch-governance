'use client'

import { SpringCheckbox } from '@/shared/ui/motion/spring-checkbox'
import { REASON_MAX, REASON_MIN } from '@tig/rules'

import { useQuery } from '@tanstack/react-query'
import { Archive, FilePlus2, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { useSubmit } from '@/shared/lib/use-submit'
import { Button } from '@/shared/ui/button'
import { Alert, Textarea } from '@/shared/ui/field'
import { HoldButton } from '@/shared/ui/motion/hold-button'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { reviewApi, reviewQueries, type ReviewArea, type ReviewableVersion } from './review-area'
import { QueryError } from '@/shared/ui/query-error'

type Version = Pick<ReviewableVersion, 'code' | 'versionNo'> & { status: string }

export function ReviseButton({
  area,
  code,
  className,
}: {
  area: ReviewArea
  code: string
  className?: string
}) {
  const t = useTranslations(`${area}.lifecycle`)
  const router = useRouter()
  const submit = useSubmit()
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={className}
        // 성공하면 편집 화면으로 넘어가는 동안에도 다시 누르지 못하게 둔다
        disabled={submit.state !== 'idle'}
        onClick={() =>
          void submit.run(async () => {
            const draft = await reviewApi.revise(area, code)
            router.push(routes[area].edit(code, draft.versionNo))
          })
        }
      >
        <FilePlus2 aria-hidden className="size-4" />
        {t('revise')}
      </Button>
      {submit.error ? <Alert tone="error">{submit.error}</Alert> : null}
    </>
  )
}

/**
 * 폐기의 두 갈래. 한 번도 승인되지 않은 초안은 검토 없이 바로 폐기(discard)하고, 승인본은 대체 문서와
 * 검토자를 정해 폐기를 요청(request)한다. 어느 쪽인지는 버전 상태로 여기 한곳에서 정한다.
 */
type DeprecationMode = 'discard' | 'request'

const deprecationModeOf = (version: Version): DeprecationMode =>
  version.status === 'approved' ? 'request' : 'discard'

const MODE_TEXT = {
  discard: {
    trigger: 'discard',
    title: 'discardTitle',
    lead: 'discardLead',
    hold: 'holdDiscard',
    notReady: 'needReason',
  },
  request: {
    trigger: 'deprecateRequest',
    title: 'deprecateTitle',
    lead: 'deprecateLead',
    hold: 'holdRequest',
    notReady: 'needMore',
  },
} as const satisfies Record<DeprecationMode, Record<string, string>>

export function DeprecateDialog({
  area,
  version,
  onDone,
}: {
  area: ReviewArea
  version: Version
  /** 끝난 뒤 할 일. 없으면 화면을 새로 읽는다 */
  onDone?: () => void
}) {
  const t = useTranslations(`${area}.lifecycle`)
  const router = useRouter()
  const submit = useSubmit()
  const mode = deprecationModeOf(version)
  const text = MODE_TEXT[mode]
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [replacement, setReplacement] = useState<string | null>(null)
  const [reviewers, setReviewers] = useState<string[]>([])
  const reasonReady = reason.trim().length >= REASON_MIN
  const ready = mode === 'discard' ? reasonReady : reasonReady && reviewers.length > 0

  /** 성공하면 true — 길게 누르기 버튼이 완료 표시를 성공 뒤에만 띄우고, 실패면 다시 누를 수 있게 돌아간다 */
  const confirm = () =>
    submit.run(async () => {
      await reviewApi.deprecate(
        area,
        version.code,
        mode === 'discard'
          ? { reason: reason.trim() }
          : {
              reason: reason.trim(),
              ...(replacement ? { replacementCode: replacement } : {}),
              reviewerIds: reviewers,
            },
      )
      setOpen(false)
      if (onDone) onDone()
      else router.refresh()
    })

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button type="button" variant="ghost" size="sm" className="text-st-rejected hover:bg-st-rejected/8">
          <Archive aria-hidden className="size-4" />
          {t(text.trigger)}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[85dvh] w-[calc(100%-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-black text-brand">{t(text.title)}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
                {t(text.lead)}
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
            <Textarea
              rows={3}
              maxLength={REASON_MAX}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="font-normal"
            />
            <span className="text-xs font-normal text-muted">{t('reasonHint', { min: REASON_MIN })}</span>
          </label>
          {mode === 'request' ? (
            <RequestFields
              area={area}
              version={version}
              replacement={replacement}
              onReplacement={setReplacement}
              reviewers={reviewers}
              onReviewers={setReviewers}
            />
          ) : null}
          {submit.error ? <Alert tone="error">{submit.error}</Alert> : null}
          {ready ? (
            <HoldButton
              label={t(text.hold)}
              doneLabel={t('done')}
              onConfirm={confirm}
              className="self-stretch"
            >
              {t(text.hold)}
            </HoldButton>
          ) : (
            <p className="text-xs text-muted">{t(text.notReady)}</p>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** 폐기 요청에만 있는 칸: 대체 문서(선택)와 검토자. 대화 상자가 열려 있을 때만 그려지므로 조회도 그때만 한다 */
function RequestFields({
  area,
  version,
  replacement,
  onReplacement,
  reviewers,
  onReviewers,
}: {
  area: ReviewArea
  version: Version
  replacement: string | null
  onReplacement: (code: string | null) => void
  reviewers: string[]
  onReviewers: (update: (current: string[]) => string[]) => void
}) {
  const t = useTranslations(`${area}.lifecycle`)
  const [q, setQ] = useState('')
  const term = q.trim()
  const options = useQuery({ ...reviewQueries.approvedReplacements(area, term), enabled: term.length > 0 })
  const candidates = useQuery(
    reviewQueries.reviewerCandidates(area, { code: version.code, versionNo: version.versionNo }),
  )
  return (
    <>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold">{t('replacement')}</p>
        {replacement ? (
          <span className="inline-flex items-center gap-2 self-start rounded-full border bg-background py-1 pr-1 pl-3 font-mono text-xs font-bold">
            {replacement}
            <button
              type="button"
              aria-label={t('clearReplacement')}
              onClick={() => onReplacement(null)}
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
            <QueryError query={options} compact />
            <ul className="flex flex-col">
              {(options.data ?? [])
                .filter((item) => item.code !== version.code)
                .map((item) => (
                  <li key={item.code}>
                    <button
                      type="button"
                      onClick={() => onReplacement(item.code)}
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
        <legend className="mb-1.5 text-sm font-bold">{t('reviewers')}</legend>
        <QueryError query={candidates} compact />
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
              <SpringCheckbox
                label={c.name}
                checked={on}
                onCheckedChange={(next) =>
                  onReviewers((r) =>
                    next
                      ? [...r.filter((id) => id !== c.userId), c.userId]
                      : r.filter((id) => id !== c.userId),
                  )
                }
              />
              {c.name}
            </label>
          )
        })}
      </fieldset>
    </>
  )
}
