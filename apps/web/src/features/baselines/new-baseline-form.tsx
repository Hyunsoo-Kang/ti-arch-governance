'use client'

import { TITLE_MAX } from '@tig/rules'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useSubmit } from '@/shared/lib/use-submit'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import { LoadingButton } from '@/shared/ui/motion/loading-button'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import {
  type DivisionOption,
  type Scope,
  type ScopeCode,
  ScopePicker,
  scopeReady,
} from '@/shared/review/scope-picker'
import { AREAS, type Area } from '@/shared/lib/areas'
import { routes } from '@/shared/lib/routes'

export function NewBaselineForm({
  writable,
  divisions,
}: {
  writable: Partial<Record<Area, { common: boolean; divisions: ScopeCode[] }>>
  divisions: DivisionOption[]
}) {
  const t = useTranslations('baselines.new')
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
  const submission = useSubmit()
  const ready = name.trim().length > 0 && scopeReady(scope)

  async function submit() {
    await submission.run(async () => {
      const { code } = await unwrap(
        api.POST('/api/v1/baselines', { body: { area, name: name.trim(), scope } }),
      )
      router.push(routes.baselines.edit(code))
    })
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
        <legend className="mb-2 text-sm font-black text-brand">{t('area')}</legend>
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

      <ScopePicker
        area="baselines"
        value={scope}
        onChange={setScope}
        divisions={divisions}
        writable={allowed}
        onlyWritable
      />

      <SpringyInput
        label={t('name')}
        value={name}
        maxLength={TITLE_MAX}
        onChange={(event) => setName(event.target.value)}
      />
      <p className="-mt-3 text-xs text-muted">{t('nameHint')}</p>

      {submission.error ? <Alert tone="error">{submission.error}</Alert> : null}
      <LoadingButton type="submit" state={submission.state} successLabel={t('created')} disabled={!ready}>
        {t('submit')}
      </LoadingButton>
    </form>
  )
}
