'use client'

import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Plus } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { type SystemRef, SystemCombobox } from '@/shared/ui/system-combobox'

type DivisionCode = 'COMMON' | 'FIN' | 'AIR' | 'LOG' | 'MOB'
type Gate = { id: string; name: string; description: string | null; skippable: boolean }
type CycleChoice = { kind: 'existing'; id: string } | { kind: 'new' }

const pill = 'h-9 rounded-full border px-4 text-sm font-bold transition-colors'

/**
 * 새 리뷰(005 FR-006·FR-007): 시스템 → 회차(고르기·새로 만들기) → 게이트. 같은 회차·게이트 리뷰가 있으면 그리로 안내한다.
 */
export function NewReviewForm({
  gates,
  systemDivisions,
  initialSystem,
}: {
  gates: Gate[]
  systemDivisions: { code: DivisionCode; name: string }[]
  initialSystem: SystemRef | null
}) {
  const t = useTranslations('reviews.new')
  const problem = useProblemMessage()
  const router = useRouter()
  const [system, setSystem] = useState<SystemRef | null>(initialSystem)
  const [cycle, setCycle] = useState<CycleChoice | null>(null)
  const [cycleName, setCycleName] = useState('')
  const [startsOn, setStartsOn] = useState('')
  const [endsOn, setEndsOn] = useState('')
  const [gateId, setGateId] = useState<string | null>(gates[0]?.id ?? null)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [existing, setExisting] = useState<string | null>(null)

  const cycles = useQuery({
    queryKey: ['review-cycles', system?.id],
    enabled: system !== null,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/systems/{systemId}/review-cycles', {
          params: { path: { systemId: system?.id ?? '' } },
        }),
      ),
  })
  const openCycles = (cycles.data ?? []).filter((c) => c.status === 'open')
  const chosen: CycleChoice | null =
    cycle ??
    (cycles.data ? (openCycles[0] ? { kind: 'existing', id: openCycles[0].id } : { kind: 'new' }) : null)

  const ready =
    system !== null &&
    gateId !== null &&
    chosen !== null &&
    (chosen.kind === 'existing' || cycleName.trim().length > 0)

  async function submit() {
    if (!system || !gateId || !chosen) return
    setState('loading')
    setError(null)
    setExisting(null)
    try {
      const { code } = await unwrap(
        api.POST('/api/v1/reviews', {
          body: {
            systemId: system.id,
            gateId,
            ...(chosen.kind === 'existing'
              ? { cycleId: chosen.id }
              : {
                  newCycle: {
                    name: cycleName.trim(),
                    ...(startsOn ? { startsOn } : {}),
                    ...(endsOn ? { endsOn } : {}),
                  },
                }),
          },
        }),
      )
      setState('success')
      router.push(`/reviews/${code}/edit`)
    } catch (cause) {
      setState('idle')
      const existingCode = cause instanceof ApiError ? cause.problem?.['code'] : undefined
      if (cause instanceof ApiError && cause.code === 'review-exists' && typeof existingCode === 'string')
        setExisting(existingCode)
      setError(problem(cause))
    }
  }

  const step = (n: number, label: string, done: boolean) => (
    <span className="flex items-center gap-2 text-sm font-black text-brand">
      <span
        className={cn(
          'grid size-6 place-items-center rounded-full text-xs transition-colors duration-300',
          done ? 'bg-primary text-white' : 'bg-surface-2 text-muted',
        )}
      >
        {n}
      </span>
      {label}
    </span>
  )

  return (
    <form
      className="flex w-full flex-col gap-7 rounded-2xl border bg-surface p-6 shadow-card"
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) void submit()
      }}
    >
      <fieldset className="flex flex-col gap-2">
        <legend>{step(1, t('system'), system !== null)}</legend>
        <p className="text-xs text-muted">{t('systemHint')}</p>
        <SystemCombobox
          value={system ? [system] : []}
          max={1}
          divisions={systemDivisions}
          onChange={(next) => {
            setSystem(next[0] ?? null)
            setCycle(null)
            setExisting(null)
            setError(null)
          }}
        />
      </fieldset>

      <fieldset
        className={cn('flex flex-col gap-2 transition-opacity', !system && 'opacity-50')}
        disabled={!system}
      >
        <legend>{step(2, t('cycle'), chosen !== null && system !== null)}</legend>
        <p className="text-xs text-muted">{system ? t('cycleHint') : t('pickSystem')}</p>
        {system ? (
          <div className="flex flex-wrap gap-2">
            {(cycles.data ?? []).map((c) => {
              const on = chosen?.kind === 'existing' && chosen.id === c.id
              const closed = c.status === 'closed'
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={on}
                  disabled={closed}
                  onClick={() => setCycle({ kind: 'existing', id: c.id })}
                  className={cn(
                    pill,
                    on ? 'border-primary bg-primary text-white' : 'bg-background hover:bg-surface-2',
                    closed && 'cursor-not-allowed opacity-50',
                  )}
                >
                  {c.label ?? c.name}
                  {closed ? <span className="ml-1 text-xs font-medium">· {t('closed')}</span> : null}
                </button>
              )
            })}
            <button
              type="button"
              aria-pressed={chosen?.kind === 'new'}
              onClick={() => setCycle({ kind: 'new' })}
              className={cn(
                pill,
                'inline-flex items-center gap-1 border-dashed',
                chosen?.kind === 'new'
                  ? 'border-primary bg-primary/10 text-brand'
                  : 'bg-background hover:bg-surface-2',
              )}
            >
              <Plus aria-hidden className="size-4" />
              {t('newCycle')}
            </button>
          </div>
        ) : null}
        {system && chosen?.kind === 'new' ? (
          <div className="grid gap-3 rounded-xl border bg-background p-4 motion-safe:animate-in motion-safe:fade-in sm:grid-cols-[1fr_10rem_10rem]">
            <SpringyInput
              label={t('cycleName')}
              placeholder={t('cycleNamePlaceholder')}
              value={cycleName}
              maxLength={80}
              onChange={(event) => setCycleName(event.target.value)}
            />
            <SpringyInput
              label={t('startsOn')}
              type="month"
              value={startsOn}
              onChange={(event) => setStartsOn(event.target.value)}
            />
            <SpringyInput
              label={t('endsOn')}
              type="month"
              value={endsOn}
              min={startsOn || undefined}
              onChange={(event) => setEndsOn(event.target.value)}
            />
          </div>
        ) : null}
      </fieldset>

      <fieldset
        className={cn('flex flex-col gap-2 transition-opacity', !system && 'opacity-50')}
        disabled={!system}
      >
        <legend>{step(3, t('gate'), gateId !== null && system !== null)}</legend>
        <p className="text-xs text-muted">{t('gateHint')}</p>
        {gates.length === 0 ? (
          <Alert tone="info">{t('noGates')}</Alert>
        ) : (
          <ol role="radiogroup" aria-label={t('gate')} className="flex flex-wrap items-stretch gap-2">
            {gates.map((g, index) => {
              const on = gateId === g.id
              return (
                <li key={g.id} className="flex items-center gap-2">
                  {index > 0 ? <ArrowRight aria-hidden className="size-4 text-muted" /> : null}
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      setGateId(g.id)
                      setExisting(null)
                    }}
                    className={cn(
                      'flex min-w-28 flex-col items-start rounded-xl border px-4 py-2 text-left transition-all',
                      on
                        ? 'border-primary bg-primary text-white shadow-card'
                        : 'bg-background hover:bg-surface-2',
                    )}
                  >
                    <span className="text-sm font-black">{g.name}</span>
                    {g.description ? (
                      <span className={cn('text-xs', on ? 'text-white/80' : 'text-muted')}>
                        {g.description}
                      </span>
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ol>
        )}
      </fieldset>

      {error ? (
        <Alert tone="error">
          {error}
          {existing ? (
            <Link href={`/reviews/${existing}`} className="ml-2 font-bold underline underline-offset-2">
              {t('exists')} ({existing})
            </Link>
          ) : null}
        </Alert>
      ) : null}
      <LoadingButton type="submit" state={state} successLabel={t('creating')} disabled={!ready}>
        {t('submit')}
      </LoadingButton>
    </form>
  )
}
