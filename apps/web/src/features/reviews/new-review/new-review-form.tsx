'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Lightbulb } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { routes } from '@/shared/lib/routes'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { formatYearMonth } from '@/shared/ui/month-range-picker'
import { ProjectSelect } from '@/shared/ui/project-select'
import { type SystemRef, SystemCombobox } from '@/shared/ui/system-combobox'
import { reviewQueries } from '../queries'
import { type CycleChoice, monthOf, periodText } from './cycle-choice'
import { CyclePicker } from './cycle-picker'
import { GateTrack } from './gate-track'
import { Step } from './step'
import { type GateOption, Ticket } from './ticket'
import { QueryError } from '@/shared/ui/query-error'

/** 같은 회차·게이트 리뷰가 있으면 그리로 안내한다 */
export function NewReviewForm({
  gates,
  systemDivisions,
  initialSystem,
  initialProject = null,
  tips,
}: {
  gates: GateOption[]
  systemDivisions: { code: Schemas['DivisionCode']; name: string }[]
  initialSystem: SystemRef | null
  /** 프로젝트 허브에서 왔을 때 미리 고른 프로젝트(`{부문}/{코드}`) */
  initialProject?: string | null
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
  const [projectCode, setProjectCode] = useState<string | null>(initialProject)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [existing, setExisting] = useState<string | null>(null)

  const cycles = useQuery({ ...reviewQueries.cycles(system?.id), enabled: system !== null })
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
      ? periodText(formatYearMonth(range.start), formatYearMonth(range.end))
      : picked
        ? periodText(monthOf(picked.startsOn), monthOf(picked.endsOn))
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
      router.push(routes.reviews.edit(code))
    } catch (cause) {
      setState('idle')
      const existingCode = cause instanceof ApiError ? cause.problem?.['code'] : undefined
      if (cause instanceof ApiError && cause.code === 'review-exists' && typeof existingCode === 'string')
        setExisting(existingCode)
      setError(problem(cause))
    }
  }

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
          {systemDone && cycles.isError ? (
            <QueryError query={cycles} compact />
          ) : systemDone ? (
            <CyclePicker
              pending={cycles.isPending}
              cycles={list}
              chosen={chosen}
              name={cycleName}
              range={range}
              onChoose={setCycle}
              onNameChange={setCycleName}
              onRangeChange={setRange}
            />
          ) : null}
        </Step>

        <Step n={3} title={t('steps.gate')} hint={t('gateHint')} done={ready} active={cycleDone} last>
          <GateTrack
            gates={gates}
            gateId={gateId}
            onPick={(id) => {
              setGateId(id)
              setExisting(null)
              setError(null)
            }}
          />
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
                  href={routes.reviews.detail(existing)}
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
