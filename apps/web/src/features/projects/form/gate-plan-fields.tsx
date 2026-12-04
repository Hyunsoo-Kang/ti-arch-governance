'use client'

import { useTranslations } from 'next-intl'
import { Field, Input } from '@/shared/ui/field'
import { QueryError } from '@/shared/ui/query-error'
import { useReviewGates } from '../queries'

export function GatePlanFields({
  plan,
  onChange,
}: {
  plan: Record<string, string>
  onChange: (gateId: string, dueOn: string) => void
}) {
  const t = useTranslations('projects.form')
  const query = useReviewGates()
  const gates = query.data ?? []
  if (query.isError) return <QueryError query={query} compact />
  if (!gates.some((g) => g.active)) return null
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-bold text-foreground">{t('gatePlan')}</legend>
      <p className="-mt-0.5 text-xs text-muted">{t('gatePlanHint')}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {gates
          .filter((g) => g.active || plan[g.id])
          .map((g) => (
            <Field key={g.id} label={g.name}>
              {(props) => (
                <Input
                  {...props}
                  type="date"
                  value={plan[g.id] ?? ''}
                  onChange={(event) => onChange(g.id, event.target.value)}
                  className="font-mono"
                />
              )}
            </Field>
          ))}
      </div>
    </fieldset>
  )
}
