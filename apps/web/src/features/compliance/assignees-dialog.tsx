'use client'

import { useQuery } from '@tanstack/react-query'
import { Check, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SkeletonList } from '@/shared/ui/skeleton'

interface Person {
  id: string
  name: string
}

/**
 * 평가 담당·자가 점검 담당 변경 대화상자(T029, FR-009). 평가 상세가 import한다.
 * 인터페이스 고정: props를 바꾸지 않는다.
 */
export function AssigneesDialog({
  code,
  systemId,
  assessor,
  selfChecker,
  open,
  onOpenChange,
  onSaved,
}: {
  code: string
  systemId: string
  assessor: { id: string; name: string }
  selfChecker: { id: string; name: string } | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}) {
  const t = useTranslations('compliance.campaigns.assignees')
  const problem = useProblemMessage()
  const [assessorId, setAssessorId] = useState(assessor.id)
  const [selfCheckerId, setSelfCheckerId] = useState<string | null>(selfChecker?.id ?? null)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const options = useQuery({
    queryKey: ['cmp-assignee-options', [systemId]],
    enabled: open,
    queryFn: () =>
      unwrap(api.GET('/api/v1/compliance/assignee-options', { params: { query: { systemId: [systemId] } } })),
  })
  const option = options.data?.[0]
  // 지금 담당이 후보에 없으면(비활성 등) 맨 앞에 둔다
  const withCurrent = (list: readonly Person[], current: Person | null) =>
    current && !list.some((p) => p.id === current.id) ? [current, ...list] : list
  const architects = withCurrent(option?.architects ?? [], assessor)
  const delivery = withCurrent(option?.delivery ?? [], selfChecker)
  const changed = assessorId !== assessor.id || selfCheckerId !== (selfChecker?.id ?? null)

  // 열릴 때마다 지금 담당으로 되돌린다(렌더 중 이전 값 비교: React 권장 방식)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setAssessorId(assessor.id)
      setSelfCheckerId(selfChecker?.id ?? null)
      setError(null)
      setState('idle')
    }
  }

  async function save() {
    setState('loading')
    setError(null)
    try {
      await unwrap(
        api.PATCH('/api/v1/compliance/assessments/{code}/assignees', {
          params: { path: { code } },
          body: {
            ...(assessorId !== assessor.id ? { assessorId } : {}),
            ...(selfCheckerId !== (selfChecker?.id ?? null) ? { selfCheckerId } : {}),
          },
        }),
      )
      setState('success')
      window.setTimeout(() => {
        setState('idle')
        onOpenChange(false)
        onSaved()
      }, 600)
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-black text-brand">{t('title')}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
                {t('lead', { code })}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('close')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>

          {options.isPending ? (
            <SkeletonList rows={2} itemClassName="h-20 p-3" />
          ) : (
            <div className="flex flex-col gap-5">
              <PeoplePicker
                legend={t('assessor')}
                hint={t('assessorHint')}
                people={architects}
                value={assessorId}
                currentId={assessor.id}
                currentLabel={t('current')}
                onChange={(id) => id && setAssessorId(id)}
              />
              <PeoplePicker
                legend={t('selfChecker')}
                hint={t('selfCheckerHint')}
                people={delivery}
                value={selfCheckerId}
                currentId={selfChecker?.id ?? null}
                currentLabel={t('current')}
                none={t('noSelfChecker')}
                onChange={setSelfCheckerId}
              />
            </div>
          )}
          {options.error ? <Alert tone="error">{problem(options.error)}</Alert> : null}
          {error ? <Alert tone="error">{error}</Alert> : null}
          <div className="flex items-center justify-end gap-3">
            {!changed ? <span className="text-xs text-muted">{t('unchanged')}</span> : null}
            <div className="w-32">
              <LoadingButton
                type="button"
                state={state}
                successLabel={t('saved')}
                disabled={!changed || state !== 'idle'}
                onClick={() => void save()}
              >
                {t('save')}
              </LoadingButton>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** 사람 고르기: 알약 단추 묶음(radiogroup). 고른 알약에 체크가 튀어나온다 */
function PeoplePicker({
  legend,
  hint,
  people,
  value,
  currentId,
  currentLabel,
  none,
  onChange,
}: {
  legend: string
  hint: string
  people: readonly Person[]
  value: string | null
  currentId: string | null
  currentLabel: string
  none?: string
  onChange: (id: string | null) => void
}) {
  const choices: { id: string | null; name: string }[] = [
    ...(none !== undefined ? [{ id: null, name: none }] : []),
    ...people,
  ]
  return (
    <fieldset>
      <legend className="text-sm font-black text-brand">{legend}</legend>
      <p className="mt-0.5 text-xs text-muted">{hint}</p>
      <div role="radiogroup" aria-label={legend} className="mt-2 flex flex-wrap gap-1.5">
        {choices.map((p) => {
          const on = value === p.id
          return (
            <button
              key={p.id ?? 'none'}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(p.id)}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-bold transition-all duration-200 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                on
                  ? 'border-transparent bg-action text-white shadow-sm'
                  : 'bg-background text-muted hover:border-muted hover:text-foreground',
                p.id === null && !on && 'border-dashed',
              )}
            >
              {on ? <Check aria-hidden className="size-3.5 m-check-pop" strokeWidth={3} /> : null}
              {p.name}
              {p.id !== null && p.id === currentId ? (
                <span className={cn('text-[11px] font-medium', on ? 'text-white/80' : 'text-muted')}>
                  {currentLabel}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
