'use client'

import { SpringCheckbox } from '@/shared/ui/motion/spring-checkbox'
import { useQuery } from '@tanstack/react-query'
import { Check, Send, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { REASON_MIN } from '@tig/rules'
import { ApiError } from '@/shared/lib/api/problem'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SkeletonList } from '@/shared/ui/skeleton'
import { type BaselineConflict, BaselineExceptionPanel, requirementsOf } from './baseline-exception-panel'
import { reviewApi, reviewQueries, type ReviewArea, type ReviewableVersion } from './review-area'
import { QueryError } from '@/shared/ui/query-error'

type Version = ReviewableVersion

function scopeCodes(version: Pick<Version, 'scope'>): string[] {
  return version.scope.kind === 'common' ? ['COMMON'] : (version.scope.codes ?? [])
}

export function ReviewerPicker<V extends Version>({
  area,
  version,
  divisionNames,
  mode,
  exclude = [],
  onDone,
  trigger,
  beforeOpen,
  exception,
  onInvalid,
}: {
  area: ReviewArea
  /** 검토 요청이 본문 필수 항목 누락으로 막혔을 때(편집기가 그 구역을 표시한다) */
  onInvalid?: ((errors: { field: string; message: string }[]) => void) | undefined
  /** ADR: 기준선과 어긋난 항목. 있으면 예외 사유와 그 기준선 쪽 검토자가 필요하다 */
  exception?: BaselineConflict[]
  version: V
  divisionNames: Record<string, string>
  mode: 'request' | 'add'
  exclude?: string[]
  onDone: (next: V) => void
  trigger: React.ReactNode
  /** 열기 전 저장. false면 열지 않는다(저장 실패·충돌) */
  beforeOpen?: () => Promise<boolean>
}) {
  const t = useTranslations(`${area}.review.request`)
  const tf = useTranslations(`${area}.editor.field`)
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const needsException = mode === 'request' && (exception?.length ?? 0) > 0
  const reasonOk = !needsException || reason.trim().length >= REASON_MIN
  const path = { code: version.code, versionNo: version.versionNo }
  const candidates = useQuery({ ...reviewQueries.reviewerCandidates(area, path), enabled: open })
  const list = (candidates.data ?? []).filter((c) => !exclude.includes(c.userId))
  const scope = scopeCodes(version)
  const existing = (version.reviewRequest?.reviewers ?? []).filter((r) => !r.removed)
  const covered = new Set([
    ...existing.flatMap((r) => r.divisionCodes),
    ...list.filter((c) => picked.includes(c.userId)).flatMap((c) => c.divisionCodes),
  ])
  const missing = scope.filter((d) => !covered.has(d))
  // 기준선 검토자 요건(ADR): 후보의 meets와 어긋남의 requirementKey가 서버가 정한 같은 키로 만난다
  const met = new Set(list.filter((c) => picked.includes(c.userId)).flatMap((c) => c.meets))
  const unmet = needsException ? requirementsOf(exception ?? []).filter((r) => !met.has(r.key)) : []
  const reachable = new Set(list.flatMap((c) => c.meets))
  const nameOf = (code: string) => (code === 'COMMON' ? t('common') : (divisionNames[code] ?? code))

  /** 오류 필드 → 편집기 필드 이름. 본문 스키마별 이름(label_<schema>_<n>)이 있으면 그것을 쓴다 */
  function labelOf(field: string): string | null {
    if (field === 'name') return t('nameField')
    const schema =
      'bodySchema' in version && typeof version.bodySchema === 'string' ? version.bodySchema : null
    const bySchema = schema ? `${field}.label_${schema.replace('@', '_')}` : null
    if (bySchema && tf.has(bySchema)) return tf(bySchema)
    return tf.has(`${field}.label`) ? tf(`${field}.label`) : null
  }

  async function submit() {
    setState('loading')
    setError(null)
    try {
      const next = (
        mode === 'request'
          ? await reviewApi.request(area, path, picked, needsException ? reason.trim() : undefined)
          : await reviewApi.addReviewers(area, path, picked)
      ) as V
      setState('success')
      onDone(next)
      window.setTimeout(() => {
        setOpen(false)
        setState('idle')
        setPicked([])
      }, 700)
    } catch (cause) {
      setState('idle')
      const errors = cause instanceof ApiError ? (cause.problem?.errors ?? []) : []
      // 본문 필드 오류는 그 영역 편집기의 필드 이름으로 알린다(편집기에 없는 필드는 서버 문구 그대로)
      const content = errors.map((e) => labelOf(e.field)).filter((l): l is string => l !== null)
      setError(content.length > 0 ? t('incomplete', { fields: content.join(', ') }) : problem(cause))
      if (content.length > 0) onInvalid?.(errors)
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
        void (beforeOpen?.() ?? Promise.resolve(true)).then((saved) => saved && setOpen(true))
      }}
    >
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] overflow-y-auto w-[calc(100%-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-5 rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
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

          <div className="max-h-72 min-h-36 shrink-0 overflow-y-auto overscroll-contain rounded-xl">
            {candidates.isPending ? (
              <SkeletonList rows={3} itemClassName="p-3" />
            ) : candidates.isError ? (
              <QueryError query={candidates} compact />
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
                        <SpringCheckbox
                          label={c.name}
                          checked={on}
                          onCheckedChange={(next) =>
                            setPicked((p) =>
                              next
                                ? [...p.filter((id) => id !== c.userId), c.userId]
                                : p.filter((id) => id !== c.userId),
                            )
                          }
                        />
                        <span className="min-w-0 flex-1 font-bold">
                          {c.name}
                          {needsException && c.meets.length > 0 ? (
                            <span className="ml-2 rounded-full bg-st-needs/12 px-2 py-0.5 text-[11px] font-bold text-st-needs">
                              {t('exception.meets')}
                            </span>
                          ) : null}
                        </span>
                        <span className="text-xs text-muted">{c.divisionCodes.map(nameOf).join(' · ')}</span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {needsException ? (
            <BaselineExceptionPanel
              area={area}
              conflicts={exception ?? []}
              met={met}
              reachable={reachable}
              candidatesLoaded={candidates.data !== undefined}
              reason={reason}
              onReason={setReason}
            />
          ) : null}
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
            disabled={picked.length === 0 || missing.length > 0 || !reasonOk || unmet.length > 0}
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
