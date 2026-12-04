'use client'

import { TITLE_MAX } from '@tig/rules'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { ProjectSelect } from '@/shared/ui/project-select'
import { cn } from '@/shared/lib/cn'
import { divisionOfProjectRef } from '@/shared/lib/project-ref'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import type { DivisionOption, ScopeCode } from '@/shared/review/scope-picker'
import { AREAS, type Area } from '@/shared/lib/areas'
import { routes } from '@/shared/lib/routes'

type Scope = { kind: 'common' } | { kind: 'divisions'; codes: ScopeCode[] }

/** 아키텍트는 쓸 수 있는 영역·범위에서, 공통개발·수행팀은 소속 범위에서 제안으로 만든다(ADR-0021) */
export function NewAdrForm({
  writable: architect,
  proposer,
  divisions,
  initialProject = null,
}: {
  writable: Partial<Record<Area, { common: boolean; divisions: ScopeCode[] }>>
  proposer: { common: boolean; divisions: ScopeCode[] } | null
  divisions: DivisionOption[]
  /** 프로젝트 허브에서 왔을 때 미리 고른 프로젝트(`{부문}/{코드}`) */
  initialProject?: string | null
}) {
  const t = useTranslations('adrs.new')
  const ts = useTranslations('adrs.editor.scope')
  const writable: Partial<Record<Area, { common: boolean; divisions: ScopeCode[] }>> = proposer
    ? { AA: proposer, TA: proposer, DA: proposer }
    : architect
  const problem = useProblemMessage()
  const router = useRouter()
  const areas = AREAS.filter((a) => writable[a])
  const presetDivision = divisionOfProjectRef(initialProject) as ScopeCode | null
  const [area, setArea] = useState<Area>(
    areas.find((a) => presetDivision && writable[a]?.divisions.includes(presetDivision)) ?? areas[0] ?? 'TA',
  )
  const allowed = writable[area] ?? { common: false, divisions: [] }
  const preset = presetDivision && allowed.divisions.includes(presetDivision) ? presetDivision : null
  const initialScope = (): Scope =>
    preset
      ? { kind: 'divisions', codes: [preset] }
      : allowed.divisions.length > 0
        ? { kind: 'divisions', codes: [allowed.divisions[0] as ScopeCode] }
        : { kind: 'common' }
  const [scope, setScope] = useState<Scope>(initialScope)
  const [name, setName] = useState('')
  const [projectCode, setProjectCode] = useState<string | null>(preset ? (initialProject ?? null) : null)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const codes = scope.kind === 'divisions' ? scope.codes : []
  const ready = name.trim().length > 0 && (scope.kind === 'common' || codes.length > 0)

  async function submit() {
    setState('loading')
    setError(null)
    try {
      const { code } = await unwrap(
        api.POST('/api/v1/adrs', {
          body: {
            area,
            title: name.trim(),
            scope,
            ...(projectCode && codes.includes(divisionOfProjectRef(projectCode) as ScopeCode)
              ? { projectCode }
              : {}),
          },
        }),
      )
      setState('success')
      router.push(routes.adrs.edit(code))
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  return (
    <form
      className="flex w-full flex-col gap-6 rounded-2xl border bg-surface p-6 shadow-card"
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) void submit()
      }}
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-black text-brand">{t('area')}</legend>
        <p className="text-xs text-muted">{t('areaHint')}</p>
        <div role="radiogroup" aria-label={t('area')} className="flex gap-2">
          {areas.map((a) => (
            <button
              key={a}
              type="button"
              role="radio"
              aria-checked={area === a}
              onClick={() => {
                setArea(a)
                const next = writable[a]
                setScope(
                  next && next.divisions.length > 0
                    ? { kind: 'divisions', codes: [next.divisions[0] as ScopeCode] }
                    : { kind: 'common' },
                )
              }}
              className={cn(
                'h-9 rounded-full border px-5 text-sm font-black transition-colors',
                area === a ? 'border-primary bg-primary text-white' : 'bg-background hover:bg-surface-2',
              )}
            >
              {a}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-black text-brand">{ts('label')}</legend>
        <p className="text-xs text-muted">{ts('hint')}</p>
        <div className="flex flex-wrap gap-2">
          {allowed.common ? (
            <button
              type="button"
              aria-pressed={scope.kind === 'common'}
              onClick={() => setScope({ kind: 'common' })}
              className={cn(
                'h-9 rounded-full border px-4 text-sm font-bold transition-colors',
                scope.kind === 'common'
                  ? 'border-primary bg-primary text-white'
                  : 'bg-background hover:bg-surface-2',
              )}
            >
              {ts('common')}
            </button>
          ) : null}
          {divisions
            .filter((d) => allowed.divisions.includes(d.code))
            .map((d) => {
              const on = codes.includes(d.code)
              return (
                <button
                  key={d.code}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    setScope({
                      kind: 'divisions',
                      codes: on ? codes.filter((c) => c !== d.code) : [...codes, d.code],
                    })
                  }
                  className={cn(
                    'h-9 rounded-full border px-4 text-sm font-bold transition-colors',
                    on ? 'border-primary bg-primary/10 text-brand' : 'bg-background hover:bg-surface-2',
                  )}
                >
                  {d.name}
                </button>
              )
            })}
        </div>
      </fieldset>

      {codes.length > 0 ? (
        <ProjectSelect divisions={codes} value={projectCode} onChange={setProjectCode} />
      ) : null}

      <SpringyInput
        label={t('titleField')}
        value={name}
        maxLength={TITLE_MAX}
        onChange={(event) => setName(event.target.value)}
      />
      <p className="-mt-3 text-xs text-muted">{t('titleHint')}</p>
      {proposer ? (
        <p
          role="note"
          className="rounded-xl border border-st-waiver/40 bg-st-waiver/6 p-3 text-xs leading-relaxed text-st-waiver"
        >
          {t('proposalNote')}
        </p>
      ) : null}

      {error ? <Alert tone="error">{error}</Alert> : null}
      <LoadingButton type="submit" state={state} successLabel={t('created')} disabled={!ready}>
        {t('submit')}
      </LoadingButton>
    </form>
  )
}
