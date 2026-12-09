'use client'

import { useTranslations } from 'next-intl'
import { DatePicker } from '@/shared/ui/date-picker/date-picker'
import { Field } from '@/shared/ui/field'
import { QueryError } from '@/shared/ui/query-error'
import { useReviewGates } from '../queries'

export function GatePlanFields({
  plan,
  startsOn,
  onChange,
}: {
  plan: Record<string, string>
  /** 프로젝트 시작일. 달력이 그 달부터 열린다 */
  startsOn: string
  onChange: (gateId: string, dueOn: string) => void
}) {
  const t = useTranslations('projects.form')
  const query = useReviewGates()
  const gates = query.data ?? []
  if (query.isError) return <QueryError query={query} compact />
  if (!gates.some((g) => g.active)) return null
  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="mb-3 text-sm font-bold text-foreground">{t('gatePlan')}</legend>
      <p className="-mt-1 text-xs text-muted">{t('gatePlanHint')}</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {gates
          .filter((g) => g.active || plan[g.id])
          .map((g) => (
            <Field key={g.id} label={g.name}>
              {(props) => (
                <DatePicker
                  {...props}
                  value={plan[g.id] ?? ''}
                  min={startsOn || undefined}
                  placeholder={t('gateNone')}
                  onChange={(dueOn) => onChange(g.id, dueOn)}
                />
              )}
            </Field>
          ))}
      </div>
    </fieldset>
  )
}
