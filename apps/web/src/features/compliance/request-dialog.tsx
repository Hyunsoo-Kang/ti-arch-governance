'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Check, Info, Repeat, RotateCcw, Send, X } from 'lucide-react'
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
import { SkeletonList } from '@/shared/ui/skeleton'

type Requirement = Schemas['RequirementDto']

const candidatesKey = (code: string, versionNo: number) => ['cmp-stage-candidates', code, versionNo] as const

function useStageCandidates(code: string, versionNo: number, enabled: boolean) {
  return useQuery({
    queryKey: candidatesKey(code, versionNo),
    enabled,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/compliance/assessments/{code}/versions/{versionNo}/stage-candidates', {
          params: { path: { code, versionNo } },
        }),
      ),
  })
}

/**
 * 결재 요청(006 FR-028, ADR-0022 단계 결재): 결재선 단계마다 후보 중 한 명. 한 사람은 한 단계만 맡는다.
 * 자체 사유 예외가 있으면 그 근거 영역의 아키텍트가 결재자에 한 명 이상 있어야 한다는 요건을 함께 보인다.
 * `etag`가 없으면(보이는 버전이 최신이 아니면) 열 때 최신 버전의 etag를 읽는다.
 */
export function RequestDialog({
  code,
  versionNo,
  etag,
  requirements,
  disabled,
  trigger,
  onDone,
}: {
  code: string
  versionNo: number
  etag?: string | undefined
  requirements: Requirement[]
  disabled?: boolean
  trigger: ReactNode
  onDone: () => void
}) {
  const t = useTranslations('compliance.detail.request')
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<Record<number, string>>({})
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const stages = useStageCandidates(code, versionNo, open)
  const fresh = useQuery({
    queryKey: ['cmp-version', code, versionNo],
    enabled: open && !etag,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/compliance/assessments/{code}/versions/{versionNo}', {
          params: { path: { code, versionNo } },
        }),
      ),
  })
  const ifMatch = etag ?? fresh.data?.etag
  const list = stages.data ?? []
  const ready = list.length > 0 && list.every((s) => picked[s.order]) && ifMatch !== undefined

  async function submit() {
    setState('loading')
    setError(null)
    try {
      await unwrap(
        api.POST('/api/v1/compliance/assessments/{code}/versions/{versionNo}/review-request', {
          params: { path: { code, versionNo }, header: ifMatch ? { 'If-Match': ifMatch } : {} },
          body: { stages: list.map((s) => ({ order: s.order, userId: picked[s.order] ?? '' })) },
        }),
      )
      setState('success')
      window.setTimeout(() => {
        setOpen(false)
        setState('idle')
        setPicked({})
        onDone()
      }, 600)
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setError(null)
      }}
    >
      <Dialog.Trigger asChild disabled={disabled}>
        {trigger}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-32px)] max-w-xl -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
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

          {requirements.length > 0 ? (
            <div className="flex flex-col gap-1.5 rounded-xl border border-st-waiver/40 bg-st-waiver/6 p-3">
              <p className="flex items-center gap-1.5 text-xs font-black text-st-waiver">
                <Info aria-hidden className="size-3.5" />
                {t('requirements')}
              </p>
              <ul className="flex flex-col gap-1 text-xs">
                {requirements.map((r) => (
                  <li key={r.key} className="flex flex-wrap items-center gap-x-2">
                    <span className="font-mono font-bold">{r.label}</span>
                    <span className="text-muted">
                      {t('requirement', { area: r.area, divisions: r.divisions.join(', ') })}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {stages.isPending ? (
            <SkeletonList rows={3} itemClassName="p-3" />
          ) : stages.isError ? (
            <Alert tone="error">{problem(stages.error)}</Alert>
          ) : (
            <ol className="relative flex flex-col gap-4">
              <span aria-hidden className="absolute top-4 bottom-4 left-4 w-0.5 bg-surface-2" />
              {list.map((stage) => {
                const chosen = picked[stage.order]
                const elsewhere = new Set(
                  Object.entries(picked)
                    .filter(([order]) => Number(order) !== stage.order)
                    .map(([, id]) => id),
                )
                return (
                  <li key={stage.order} className="relative flex gap-3">
                    <span
                      className={cn(
                        'relative z-10 grid size-8 shrink-0 place-items-center rounded-full text-sm font-black transition-colors duration-300',
                        chosen ? 'bg-primary text-white' : 'bg-background text-muted ring-1 ring-surface-2',
                      )}
                    >
                      {chosen ? <Check aria-hidden className="size-4" strokeWidth={3} /> : stage.order}
                    </span>
                    <fieldset className="min-w-0 flex-1">
                      <legend className="text-sm font-black text-brand">
                        {stage.name}
                        <span className="ml-2 text-xs font-medium text-muted">
                          {stage.area ?? t('anyArea')}
                        </span>
                      </legend>
                      {stage.candidates.length === 0 ? (
                        <p className="mt-2 text-xs font-bold text-danger">{t('none')}</p>
                      ) : (
                        <div
                          role="radiogroup"
                          aria-label={t('pick', { stage: stage.name })}
                          className="mt-2 flex flex-wrap gap-1.5"
                        >
                          {stage.candidates.map((c) => {
                            const on = chosen === c.id
                            const taken = elsewhere.has(c.id)
                            return (
                              <button
                                key={c.id}
                                type="button"
                                role="radio"
                                aria-checked={on}
                                disabled={taken}
                                title={taken ? t('alreadyPicked') : undefined}
                                onClick={() => setPicked((p) => ({ ...p, [stage.order]: c.id }))}
                                className={cn(
                                  'h-8 rounded-full border px-3 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                                  on
                                    ? 'border-primary bg-primary text-white'
                                    : 'bg-background hover:bg-surface-2',
                                )}
                              >
                                {c.name}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </fieldset>
                  </li>
                )
              })}
            </ol>
          )}

          {error ? <Alert tone="error">{error}</Alert> : null}
          <LoadingButton
            type="button"
            state={state}
            successLabel={t('submitting')}
            disabled={!ready}
            onClick={() => void submit()}
          >
            <Send aria-hidden className="size-4" />
            {t('submit')}
          </LoadingButton>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/**
 * 단계 결재자 재지정(006 FR-028 → 005 FR-020): 차례가 오지 않은 단계는 언제든, 차례가 온 단계는
 * 결재자가 자격을 잃었을 때만 바꾼다. 다른 단계 결재자는 고를 수 없다.
 */
export function StageReassignDialog({
  code,
  versionNo,
  stage,
  takenIds,
  onDone,
}: {
  code: string
  versionNo: number
  stage: Schemas['CmpStageProgressDto']
  takenIds: string[]
  onDone: () => void
}) {
  const t = useTranslations('compliance.detail.reassign')
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const candidates = useStageCandidates(code, versionNo, open)
  const line = candidates.data?.find((s) => s.order === stage.order)
  const holderId = stage.reviewer?.id
  const holderEligible = line?.candidates.some((c) => c.id === holderId) ?? false
  const locked = stage.decision === 'pending' && holderEligible
  const taken = new Set(takenIds)
  const options = (line?.candidates ?? []).filter((c) => c.id !== holderId)

  async function submit() {
    if (!picked) return
    setState('loading')
    setError(null)
    try {
      await unwrap(
        api.PUT('/api/v1/compliance/assessments/{code}/versions/{versionNo}/stages/{order}/reviewer', {
          params: { path: { code, versionNo, order: stage.order } },
          body: { userId: picked },
        }),
      )
      setState('success')
      window.setTimeout(() => {
        setOpen(false)
        setState('idle')
        setPicked(null)
        onDone()
      }, 500)
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) {
          setError(null)
          setPicked(null)
        }
      }}
    >
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label={t('trigger', { stage: stage.name })}
          className="mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold text-link hover:bg-surface-2"
        >
          <Repeat aria-hidden className="size-3" />
          {t('short')}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-black text-brand">
                {t('title', { stage: stage.name })}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
                {t('lead', { name: stage.reviewer?.name ?? '—' })}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('close')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>

          {candidates.isPending ? (
            <SkeletonList rows={2} itemClassName="p-3" />
          ) : locked ? (
            <Alert tone="info">{t('locked')}</Alert>
          ) : options.length === 0 ? (
            <p className="text-sm font-bold text-danger">{t('none')}</p>
          ) : (
            <div role="radiogroup" aria-label={t('pick')} className="flex flex-wrap gap-1.5">
              {options.map((c) => {
                const on = picked === c.id
                const elsewhere = taken.has(c.id)
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={elsewhere}
                    title={elsewhere ? t('alreadyPicked') : undefined}
                    onClick={() => setPicked(c.id)}
                    className={cn(
                      'h-8 rounded-full border px-3 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                      on ? 'border-primary bg-primary text-white' : 'bg-background hover:bg-surface-2',
                    )}
                  >
                    {c.name}
                  </button>
                )
              })}
            </div>
          )}

          {error ? <Alert tone="error">{error}</Alert> : null}
          <LoadingButton
            type="button"
            state={state}
            successLabel={t('done')}
            disabled={!picked || locked}
            onClick={() => void submit()}
          >
            <Repeat aria-hidden className="size-4" />
            {t('submit')}
          </LoadingButton>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** 결재 요청 철회(006 FR-028 → 005 FR-020): 작성 중으로 돌아가고 남은 결재 할 일이 닫힌다 */
export function WithdrawRequestButton({
  code,
  versionNo,
  onDone,
}: {
  code: string
  versionNo: number
  onDone: () => void
}) {
  const t = useTranslations('compliance.detail.withdraw')
  const problem = useProblemMessage()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!confirming)
    return (
      <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(true)}>
        <RotateCcw aria-hidden className="size-4" />
        {t('label')}
      </Button>
    )
  return (
    <span role="group" aria-label={t('label')} className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted">{t('confirm')}</span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-busy={busy}
        disabled={busy}
        className="border-st-rejected/40 text-st-rejected hover:bg-st-rejected/8"
        onClick={() => {
          setBusy(true)
          setError(null)
          void unwrap(
            api.DELETE('/api/v1/compliance/assessments/{code}/versions/{versionNo}/review-request', {
              params: { path: { code, versionNo } },
            }),
          )
            .then(() => {
              setConfirming(false)
              onDone()
            })
            .catch((cause: unknown) => setError(problem(cause)))
            .finally(() => setBusy(false))
        }}
      >
        {t('label')}
      </Button>
      <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>
        {t('cancel')}
      </Button>
      {error ? (
        <span role="alert" className="w-full text-xs text-danger">
          {error}
        </span>
      ) : null}
    </span>
  )
}
