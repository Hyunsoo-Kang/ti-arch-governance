'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import type { ReviewArea } from './review-area'

export type ScopeCode = NonNullable<Schemas['PrincipleScopeDto']['codes']>[number]
export type Scope = { kind: 'common' } | { kind: 'divisions'; codes: ScopeCode[] }
export interface DivisionOption {
  code: ScopeCode
  name: string
}

export function ScopePicker({
  area = 'principles',
  value,
  onChange,
  divisions,
  writable,
  disabled,
}: {
  area?: ReviewArea
  value: Scope
  onChange: (scope: Scope) => void
  divisions: DivisionOption[]
  writable: { common: boolean; divisions: ScopeCode[] }
  disabled: boolean
}) {
  const t = useTranslations(`${area}.editor.scope`)
  const codes = value.kind === 'divisions' ? value.codes : []
  const toggle = (code: ScopeCode) =>
    onChange({
      kind: 'divisions',
      codes: codes.includes(code) ? codes.filter((c) => c !== code) : [...codes, code],
    })
  return (
    <fieldset className="flex flex-col gap-2" disabled={disabled}>
      <legend className="text-sm font-black text-brand">{t('label')}</legend>
      <p className="text-xs text-muted">{t('hint')}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={value.kind === 'common'}
          disabled={!writable.common && value.kind !== 'common'}
          onClick={() => onChange({ kind: 'common' })}
          className={cn(
            'h-9 rounded-full border px-4 text-sm font-bold transition-colors disabled:opacity-40',
            value.kind === 'common'
              ? 'border-primary bg-primary text-white'
              : 'bg-background hover:bg-surface-2',
          )}
        >
          {t('common')}
        </button>
        {divisions.map((d) => {
          const on = codes.includes(d.code)
          const can = writable.divisions.includes(d.code)
          return (
            <button
              key={d.code}
              type="button"
              aria-pressed={on}
              disabled={!can}
              title={can ? undefined : t('noPermission')}
              onClick={() => toggle(d.code)}
              className={cn(
                'h-9 rounded-full border px-4 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                on ? 'border-primary bg-primary/10 text-primary' : 'bg-background hover:bg-surface-2',
              )}
            >
              {d.name}
            </button>
          )
        })}
      </div>
      {value.kind === 'divisions' && codes.length === 0 ? (
        <p role="alert" className="text-xs text-danger">
          {t('empty')}
        </p>
      ) : null}
    </fieldset>
  )
}
