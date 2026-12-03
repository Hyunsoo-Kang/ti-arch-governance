'use client'

import type { Schemas } from '@tig/api-client'
import { UserX } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { SpringCheckbox } from '@/shared/ui/motion/spring-checkbox'
import { PersonSelect } from './person-select'
import type { Entry, Row, TargetOption } from './targets-model'

export function TargetRow({
  entry,
  index,
  row,
  target,
  option,
  editable,
  fixedSelection,
  lockedAssignees,
  divisionName,
  onChange,
}: {
  entry: Entry
  index: number
  row: Row
  target: Schemas['CampaignDto']['targets'][number] | undefined
  option: TargetOption | undefined
  editable: boolean
  fixedSelection: boolean
  lockedAssignees: boolean
  divisionName: (code: string) => string
  onChange: (patch: Partial<Row>) => void
}) {
  const t = useTranslations('compliance.campaigns.targets')
  const locked = lockedAssignees
  const isNew = editable && row.selected && !target
  return (
    <tr
      className={cn(
        'h-14 transition-colors duration-300',
        row.selected ? (isNew ? 'bg-st-review/[0.05]' : 'bg-primary/[0.04]') : 'hover:bg-surface',
      )}
      style={{ animationDelay: `${Math.min(index, 20) * 20}ms` }}
    >
      <td className="px-4 py-2">
        {editable ? (
          <SpringCheckbox
            label={t('selectRow', { name: entry.name })}
            checked={row.selected}
            disabled={fixedSelection}
            onCheckedChange={(selected) => onChange({ selected })}
          />
        ) : null}
      </td>
      <td className="px-4 py-2">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate font-bold text-foreground">{entry.name}</span>
          {isNew ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-st-review/12 px-2 py-0.5 text-[11px] font-bold text-st-review">
              <span aria-hidden className="size-1.5 rounded-full bg-current" />
              {t('newRow')}
            </span>
          ) : null}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
          {(entry.division ?? option?.division) ? (
            <span>{divisionName(entry.division ?? option?.division ?? '')}</span>
          ) : null}
          {option && !option.active ? (
            <span className="font-bold text-st-needs">{t('inactiveSystem')}</span>
          ) : null}
        </span>
      </td>
      <td className="px-3 py-2">
        {locked || !option ? (
          <span className="block truncate font-semibold">
            {target?.assessorName ?? (row.selected ? '—' : '')}
          </span>
        ) : option.architects.length === 0 ? (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-danger">
            <UserX aria-hidden className="size-3.5" />
            {t('noArchitect')}
          </span>
        ) : (
          <PersonSelect
            label={t('assessorFor', { name: entry.name })}
            value={row.assessorId}
            options={option.architects}
            placeholder={t('pickAssessor')}
            inactiveLabel={t('inactiveUser')}
            currentName={target?.assessorName}
            disabled={!row.selected}
            onChange={(assessorId) => onChange({ assessorId })}
          />
        )}
      </td>
      <td className="px-3 py-2">
        {locked || !option ? (
          <span className="block truncate text-muted">
            {target ? (target.selfCheckerName ?? t('noSelfChecker')) : ''}
          </span>
        ) : (
          <PersonSelect
            label={t('selfCheckerFor', { name: entry.name })}
            value={row.selfCheckerId}
            options={option.delivery}
            none={t('noSelfChecker')}
            inactiveLabel={t('inactiveUser')}
            currentName={target?.selfCheckerName}
            disabled={!row.selected}
            onChange={(selfCheckerId) => onChange({ selfCheckerId })}
          />
        )}
      </td>
      <td className="px-4 py-2 text-right">
        {target?.assessmentCode ? (
          <Link
            href={routes.compliance.detail(target.assessmentCode)}
            className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-1 font-mono text-[11px] font-black text-brand hover:bg-primary/20"
          >
            {target.assessmentCode}
          </Link>
        ) : (
          <span className="text-xs text-muted">—</span>
        )}
      </td>
    </tr>
  )
}
