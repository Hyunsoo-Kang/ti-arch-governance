'use client'

import { useQuery } from '@tanstack/react-query'
import { Check, ClipboardCheck, Lightbulb, Plus, Route, Users } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { type ReactNode, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { formatYearMonth, MonthRangePicker } from '@/shared/ui/month-range-picker'
import { Skeleton } from '@/shared/ui/skeleton'
import { ProjectSelect } from '@/shared/ui/project-select'
import { type SystemRef, SystemCombobox } from '@/shared/ui/system-combobox'

type DivisionCode = 'COMMON' | 'FIN' | 'AIR' | 'LOG' | 'MOB'
export interface GateOption {
  id: string
  name: string
  description: string | null
  skippable: boolean
  checklistVersionNo: number | null
  approvalLineVersionNo: number | null
}
type CycleChoice = { kind: 'existing'; id: string } | { kind: 'new' }

/** "2027-01-01" 같은 날짜 → "2027.01" */
const monthOf = (date: string | null) => (date ? formatYearMonth(date.slice(0, 7)) : '')

/** 단계 하나: 왼쪽 레일의 역(번호 → 체크)과 카드. 앞 단계를 마치면 레일이 차오른다 */
function Step({
  n,
  title,
  hint,
  done,
  active,
  last,
  children,
}: {
  n: number
  title: string
  hint: string
  done: boolean
  active: boolean
  last?: boolean
  children: ReactNode
}) {
  return (
    <li className="relative grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4">
      {last ? null : (
        <span
          aria-hidden
          className="absolute top-11 bottom-0 left-[19px] w-0.5 overflow-hidden rounded-full bg-surface-2"
        >
          <span
            className={cn(
              'block h-full w-full origin-top bg-primary transition-transform duration-700 ease-out motion-reduce:transition-none',
              done ? 'scale-y-100' : 'scale-y-0',
            )}
          />
        </span>
      )}
      <span
        aria-hidden
        className={cn(
          'relative z-10 grid size-10 place-items-center rounded-full text-sm font-black transition-all duration-500',
          done
            ? 'bg-primary text-white shadow-card'
            : active
              ? 'bg-background text-brand ring-2 ring-primary'
              : 'bg-surface-2 text-muted',
        )}
      >
        {active && !done ? (
          <span className="absolute inset-0 rounded-full ring-2 ring-primary/40 motion-safe:animate-ping" />
        ) : null}
        {done ? <Check className="size-5 animate-in zoom-in-50" strokeWidth={3} /> : n}
      </span>
      <fieldset
        disabled={!active && !done}
        className={cn(
          'mb-6 min-w-0 rounded-2xl border bg-surface p-5 transition-all duration-500',
          active && !done ? 'border-primary/40 shadow-card' : '',
          !active && !done && 'opacity-55',
        )}
      >
        <legend className="sr-only">{title}</legend>
        <p aria-hidden className="text-[15px] font-black text-brand">
          {title}
        </p>
        <p className="mt-0.5 mb-4 text-xs text-muted">{hint}</p>
        {children}
      </fieldset>
    </li>
  )
}

/** 탑승권 모양 미리 보기: 고른 시스템 → 게이트를 노선처럼 잇고, 값이 바뀌면 굴러 들어온다 */
function Ticket({
  system,
  cycle,
  period,
  gate,
  ready,
  children,
}: {
  system: string | null
  cycle: string | null
  period: string
  gate: GateOption | null
  ready: boolean
  children: ReactNode
}) {
  const t = useTranslations('reviews.new.ticket')
  const Value = ({ value, placeholder }: { value: string | null; placeholder: string }) => (
    <span
      key={value ?? ''}
      className={cn(
        'block truncate duration-300 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1',
        value ? 'text-foreground' : 'text-muted/60',
      )}
    >
      {value || placeholder}
    </span>
  )
  return (
    <div className="overflow-hidden rounded-3xl bg-surface shadow-card ring-1 ring-black/5">
      <div className="relative overflow-hidden bg-[linear-gradient(135deg,#071447_0%,#13308f_55%,#2f6fe4_100%)] px-6 pt-5 pb-6 text-white">
        <span
          aria-hidden
          className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-white/10 blur-2xl"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-25 [mask-image:linear-gradient(to_left,black,transparent_70%)] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:14px_14px]"
        />
        <div className="flex items-center justify-between text-[11px] font-black tracking-[0.25em] text-white/70">
          <span>{t('eyebrow')}</span>
          <span className="font-mono tracking-normal">{t('code')}</span>
        </div>
        <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-widest text-white/60">{t('from')}</p>
            <p key={system ?? ''} className="truncate text-lg font-black animate-in fade-in">
              {system ?? '———'}
            </p>
          </div>
          <div aria-hidden className="relative flex w-20 items-center">
            <span className="h-px w-full border-t border-dashed border-white/50" />
            <span
              className={cn(
                'absolute grid size-7 place-items-center rounded-full bg-white text-brand shadow transition-all duration-700 ease-out',
                gate ? 'left-[calc(100%-1.75rem)]' : system ? 'left-[calc(50%-0.875rem)]' : 'left-0',
              )}
            >
              <Route className="size-3.5" />
            </span>
          </div>
          <div className="min-w-0 text-right">
            <p className="text-[10px] font-bold tracking-widest text-white/60">{t('to')}</p>
            <p key={gate?.id ?? ''} className="truncate text-lg font-black animate-in fade-in">
              {gate?.name ?? '———'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-4 px-6 py-5 text-sm font-bold">
        <div className="col-span-2 min-w-0">
          <p className="text-[10px] font-bold tracking-widest text-muted">{t('cycle')}</p>
          <Value value={cycle} placeholder={t('pending')} />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold tracking-widest text-muted">{t('period')}</p>
          <span className="font-mono tabular-nums">
            <Value value={period} placeholder="—" />
          </span>
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold tracking-widest text-muted">{t('templates')}</p>
          <span className="flex items-center gap-2 font-mono text-xs tabular-nums">
            <span className="inline-flex items-center gap-1">
              <ClipboardCheck aria-hidden className="size-3.5 text-muted" />
              {gate?.checklistVersionNo ? `v${gate.checklistVersionNo}` : '—'}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users aria-hidden className="size-3.5 text-muted" />
              {gate?.approvalLineVersionNo ? `v${gate.approvalLineVersionNo}` : '—'}
            </span>
          </span>
        </div>
      </div>

      <div aria-hidden className="relative h-6">
        <span className="absolute top-1/2 -left-3 size-6 -translate-y-1/2 rounded-full bg-background" />
        <span className="absolute top-1/2 -right-3 size-6 -translate-y-1/2 rounded-full bg-background" />
        <span className="absolute top-1/2 right-5 left-5 border-t-2 border-dashed border-surface-2" />
      </div>

      <div className="flex flex-col gap-3 px-6 pt-2 pb-6">
        <div aria-hidden className="flex h-8 items-end justify-between opacity-70">
          {Array.from({ length: 56 }, (_, i) => (
            <span
              key={i}
              className={cn('bg-foreground transition-all duration-500', ready ? 'opacity-90' : 'opacity-15')}
              style={{
                width: i % 3 === 0 ? 3 : 1.5,
                height: `${55 + ((i * 37) % 45)}%`,
                transitionDelay: `${i * 12}ms`,
              }}
            />
          ))}
        </div>
        {children}
      </div>
    </div>
  )
}

/**
 * 새 리뷰(005 FR-006·FR-007): 시스템 → 회차(고르기·새로 만들기) → 게이트. 같은 회차·게이트 리뷰가 있으면 그리로 안내한다.
 */
export function NewReviewForm({
  gates,
  systemDivisions,
  initialSystem,
  tips,
}: {
  gates: GateOption[]
  systemDivisions: { code: DivisionCode; name: string }[]
  initialSystem: SystemRef | null
  tips: string[]
}) {
  const t = useTranslations('reviews.new')
  const problem = useProblemMessage()
  const router = useRouter()
  const [system, setSystem] = useState<SystemRef | null>(initialSystem)
  const [cycle, setCycle] = useState<CycleChoice | null>(null)
  const [cycleName, setCycleName] = useState('')
  const [range, setRange] = useState<{ start: string; end: string }>({ start: '', end: '' })
  const [gateId, setGateId] = useState<string | null>(null)
  const [projectCode, setProjectCode] = useState<string | null>(null)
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
  const list = cycles.data ?? []
  const openCycles = list.filter((c) => c.status === 'open')
  const chosen: CycleChoice | null =
    cycle ??
    (cycles.data ? (openCycles[0] ? { kind: 'existing', id: openCycles[0].id } : { kind: 'new' }) : null)
  const picked = chosen?.kind === 'existing' ? list.find((c) => c.id === chosen.id) : undefined
  const gate = gates.find((g) => g.id === gateId) ?? null

  const systemDone = system !== null
  const cycleDone =
    systemDone && chosen !== null && (chosen.kind === 'existing' || cycleName.trim().length > 0)
  const ready = cycleDone && gate !== null

  const period =
    chosen?.kind === 'new'
      ? [formatYearMonth(range.start), formatYearMonth(range.end)].filter(Boolean).join(' – ')
      : picked
        ? [monthOf(picked.startsOn), monthOf(picked.endsOn)].filter(Boolean).join(' – ')
        : ''

  async function submit() {
    if (!system || !gate || !chosen) return
    setState('loading')
    setError(null)
    setExisting(null)
    try {
      const { code } = await unwrap(
        api.POST('/api/v1/reviews', {
          body: {
            systemId: system.id,
            gateId: gate.id,
            ...(projectCode ? { projectCode } : {}),
            ...(chosen.kind === 'existing'
              ? { cycleId: chosen.id }
              : {
                  newCycle: {
                    name: cycleName.trim(),
                    ...(range.start ? { startsOn: range.start } : {}),
                    ...(range.end ? { endsOn: range.end } : {}),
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

  const gateIndex = gates.findIndex((g) => g.id === gateId)

  return (
    <form
      className="grid w-full items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]"
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) void submit()
      }}
    >
      <ol className="min-w-0">
        <Step n={1} title={t('steps.system')} hint={t('systemHint')} done={systemDone} active>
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
          {system ? (
            <div className="mt-4 max-w-sm">
              <ProjectSelect systemId={system.id} value={projectCode} onChange={setProjectCode} />
            </div>
          ) : null}
        </Step>

        <Step
          n={2}
          title={t('steps.cycle')}
          hint={systemDone ? t('cycleHint') : t('pickSystem')}
          done={cycleDone}
          active={systemDone}
        >
          {systemDone ? (
            cycles.isPending ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <Skeleton className="h-[72px] rounded-xl" />
                <Skeleton className="h-[72px] rounded-xl" />
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <div role="radiogroup" aria-label={t('cycle')} className="grid gap-2 sm:grid-cols-2">
                  {list.map((c) => {
                    const on = chosen?.kind === 'existing' && chosen.id === c.id
                    const closed = c.status === 'closed'
                    const span = [monthOf(c.startsOn), monthOf(c.endsOn)].filter(Boolean).join(' – ')
                    return (
                      <button
                        key={c.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        disabled={closed}
                        onClick={() => setCycle({ kind: 'existing', id: c.id })}
                        className={cn(
                          'group relative flex flex-col items-start gap-1 overflow-hidden rounded-xl border bg-background p-3.5 text-left transition-all duration-300',
                          on
                            ? 'border-primary ring-2 ring-primary/20'
                            : 'hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-card',
                          closed && 'cursor-not-allowed opacity-50 hover:translate-y-0 hover:shadow-none',
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            'absolute top-0 left-0 h-full w-1 bg-primary transition-transform duration-300 origin-top',
                            on ? 'scale-y-100' : 'scale-y-0',
                          )}
                        />
                        <span className="flex w-full items-center justify-between gap-2">
                          <span className="truncate text-sm font-black text-foreground">
                            {c.label ?? c.name}
                          </span>
                          {on ? (
                            <span className="grid size-5 place-items-center rounded-full bg-primary text-white animate-in zoom-in-50">
                              <Check aria-hidden className="size-3" strokeWidth={3} />
                            </span>
                          ) : closed ? (
                            <span className="text-[11px] font-bold text-muted">{t('closed')}</span>
                          ) : null}
                        </span>
                        <span className="font-mono text-xs text-muted tabular-nums">
                          {span || t('noPeriod')}
                        </span>
                      </button>
                    )
                  })}
                  <button
                    type="button"
                    role="radio"
                    aria-checked={chosen?.kind === 'new'}
                    onClick={() => setCycle({ kind: 'new' })}
                    className={cn(
                      'flex min-h-[72px] items-center justify-center gap-2 rounded-xl border-2 border-dashed p-3.5 text-sm font-black transition-all duration-300',
                      chosen?.kind === 'new'
                        ? 'border-primary bg-primary/5 text-brand'
                        : 'text-muted hover:border-primary/50 hover:text-brand',
                    )}
                  >
                    <Plus
                      aria-hidden
                      className={cn(
                        'size-4 transition-transform duration-300',
                        chosen?.kind === 'new' && 'rotate-90',
                      )}
                    />
                    {t('newCycle')}
                  </button>
                </div>
                {chosen?.kind === 'new' ? (
                  <div className="grid gap-4 rounded-xl bg-background p-4 ring-1 ring-black/5 duration-300 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                    <SpringyInput
                      label={t('cycleName')}
                      placeholder={t('cycleNamePlaceholder')}
                      value={cycleName}
                      maxLength={80}
                      onChange={(event) => setCycleName(event.target.value)}
                    />
                    <MonthRangePicker
                      label={t('period')}
                      start={range.start}
                      end={range.end}
                      onChange={setRange}
                    />
                  </div>
                ) : null}
              </div>
            )
          ) : null}
        </Step>

        <Step n={3} title={t('steps.gate')} hint={t('gateHint')} done={ready} active={cycleDone} last>
          {gates.length === 0 ? (
            <Alert tone="info">{t('noGates')}</Alert>
          ) : (
            <div role="radiogroup" aria-label={t('gate')} className="relative pt-1 pb-2">
              <span
                aria-hidden
                className="absolute top-[21px] right-[8%] left-[8%] h-1 overflow-hidden rounded-full bg-surface-2"
              >
                <span
                  className="block h-full origin-left bg-primary transition-transform duration-700 ease-out motion-reduce:transition-none"
                  style={{
                    transform: `scaleX(${gateIndex <= 0 || gates.length < 2 ? 0 : gateIndex / (gates.length - 1)})`,
                  }}
                />
              </span>
              <ol
                className="relative grid"
                style={{ gridTemplateColumns: `repeat(${gates.length}, minmax(0, 1fr))` }}
              >
                {gates.map((g, index) => {
                  const on = gateId === g.id
                  const passed = gateIndex > index
                  return (
                    <li key={g.id} className="flex justify-center">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => {
                          setGateId(g.id)
                          setExisting(null)
                          setError(null)
                        }}
                        className="group flex w-full flex-col items-center gap-2 rounded-xl px-1 pb-2 text-center focus-visible:outline-none"
                      >
                        <span
                          className={cn(
                            'relative grid size-11 place-items-center rounded-full border-4 border-surface text-sm font-black transition-all duration-500',
                            on
                              ? 'scale-110 bg-primary text-white shadow-card'
                              : passed
                                ? 'bg-primary/80 text-white'
                                : 'bg-background text-muted ring-1 ring-surface-2 group-hover:ring-primary/60',
                            'group-focus-visible:ring-2 group-focus-visible:ring-primary',
                          )}
                        >
                          {on ? (
                            <span className="absolute inset-0 rounded-full bg-primary/40 motion-safe:animate-ping" />
                          ) : null}
                          <span className="relative">{index + 1}</span>
                        </span>
                        <span
                          className={cn(
                            'text-sm font-black transition-colors',
                            on ? 'text-brand' : 'text-foreground',
                          )}
                        >
                          {g.name}
                        </span>
                        {g.description ? (
                          <span className="line-clamp-2 max-w-40 text-[11px] leading-snug text-muted">
                            {g.description}
                          </span>
                        ) : null}
                        {g.skippable ? (
                          <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-bold text-muted">
                            {t('skippable')}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  )
                })}
              </ol>
            </div>
          )}
        </Step>
      </ol>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-20">
        <Ticket
          system={system?.name ?? null}
          cycle={
            chosen?.kind === 'new' ? cycleName.trim() || null : picked ? (picked.label ?? picked.name) : null
          }
          period={period}
          gate={gate}
          ready={ready}
        >
          {error ? (
            <Alert tone="error">
              {error}
              {existing ? (
                <Link
                  href={`/reviews/${existing}`}
                  className="mt-1 block font-bold underline underline-offset-2"
                >
                  {t('exists')} ({existing})
                </Link>
              ) : null}
            </Alert>
          ) : null}
          <LoadingButton type="submit" state={state} successLabel={t('creating')} disabled={!ready}>
            {t('submit')}
          </LoadingButton>
        </Ticket>
        {tips.length > 0 ? (
          <ul className="flex flex-col gap-2 px-2 text-xs leading-relaxed text-muted">
            {tips.map((tip) => (
              <li key={tip} className="flex gap-2">
                <Lightbulb aria-hidden className="mt-0.5 size-3.5 shrink-0 text-st-waiver" />
                {tip}
              </li>
            ))}
          </ul>
        ) : null}
      </aside>
    </form>
  )
}
