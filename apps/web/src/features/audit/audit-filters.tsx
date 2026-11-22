'use client'

import { Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { FilterSelect } from '@/shared/ui/filter-select'
import { KINDS, type Kind, PERIODS, type Period } from './audit-period'

export function AuditFilters({
  period,
  kind,
  actor,
  onPeriod,
  onKind,
  onActor,
}: {
  period: Period
  kind: Kind
  actor: string
  onPeriod: (period: Period) => void
  onKind: (kind: Kind) => void
  onActor: (actor: string) => void
}) {
  const t = useTranslations('audit')
  const [draft, setDraft] = useState(actor)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <form
        role="search"
        className="w-full sm:w-80"
        onSubmit={(event) => {
          event.preventDefault()
          onActor(draft.trim())
        }}
      >
        <SpringyInput
          label={t('actorSearch')}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          value={draft}
          maxLength={100}
          autoComplete="off"
          size="sm"
          trailing={<Search aria-hidden strokeWidth={1.75} className="size-4 text-muted" />}
          onChange={(event) => setDraft(event.target.value)}
        />
      </form>
      <FilterSelect
        label={t('period')}
        value={period}
        options={PERIODS.map((v) => ({ value: v, label: t(`periods.${v}`) }))}
        onChange={onPeriod}
      />
      <FilterSelect
        label={t('kind')}
        value={kind}
        options={KINDS.map((v) => ({ value: v, label: t(`kinds.${v}`) }))}
        onChange={onKind}
      />
    </div>
  )
}
