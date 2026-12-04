'use client'

import { TITLE_MAX } from '@tig/rules'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import type { DivisionOption, ScopeCode } from '@/shared/review/scope-picker'
import { AREAS, type Area } from '@/shared/lib/areas'
import { routes } from '@/shared/lib/routes'

type Scope = { kind: 'common' } | { kind: 'divisions'; codes: ScopeCode[] }

export function NewBaselineForm({
  writable,
  divisions,
}: {
  writable: Partial<Record<Area, { common: boolean; divisions: ScopeCode[] }>>
  divisions: DivisionOption[]
}) {
  const t = useTranslations('baselines.new')
  const ts = useTranslations('baselines.editor.scope')
  const problem = useProblemMessage()
  const router = useRouter()
  const areas = AREAS.filter((a) => writable[a])
  const [area, setArea] = useState<Area>(areas[0] ?? 'TA')
  const allowed = writable[area] ?? { common: false, divisions: [] }
  const initialScope = (): Scope =>
    allowed.divisions.length > 0
      ? { kind: 'divisions', codes: [allowed.divisions[0] as ScopeCode] }
      : { kind: 'common' }
  const [scope, setScope] = useState<Scope>(initialScope)
  const [name, setName] = useState('')
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const codes = scope.kind === 'divisions' ? scope.codes : []
  const ready = name.trim().length > 0 && (scope.kind === 'common' || codes.length > 0)

  async function submit() {
    setState('loading')
    setError(null)
    try {
      const { code } = await unwrap(
        api.POST('/api/v1/baselines', { body: { area, name: name.trim(), scope } }),
      )
      setState('success')
      router.push(routes.baselines.edit(code))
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

      <SpringyInput
        label={t('name')}
        value={name}
        maxLength={TITLE_MAX}
        onChange={(event) => setName(event.target.value)}
      />
      <p className="-mt-3 text-xs text-muted">{t('nameHint')}</p>

      {error ? <Alert tone="error">{error}</Alert> : null}
      <LoadingButton type="submit" state={state} successLabel={t('created')} disabled={!ready}>
        {t('submit')}
      </LoadingButton>
    </form>
  )
}
