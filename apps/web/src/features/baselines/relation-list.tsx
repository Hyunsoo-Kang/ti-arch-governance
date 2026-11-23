'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'

type Relation = Schemas['TechnologyRelationDto']

/** 화면에 보일 관계: 나가는 관계 전부 + 들어오는 후속 관계(“후속 기술”) */
export function visibleRelations(relations: readonly Relation[]): (Relation & { label: string })[] {
  return relations
    .filter((r) => r.direction === 'out' || r.kind === 'succeeds')
    .map((r) => ({ ...r, label: r.direction === 'in' ? 'succeededBy' : r.kind }))
}

/** 기술 관계 한 줄 표시(FR-036). hrefOf가 주소를 주면 그 항목으로 이동한다. */
export function RelationList({
  relations,
  hrefOf,
  className,
  onSelect,
}: {
  relations: readonly Relation[]
  hrefOf?: (technologyId: string) => string | null
  className?: string
  onSelect?: (technologyId: string) => void
}) {
  const t = useTranslations('baselines.relations')
  const list = visibleRelations(relations)
  if (list.length === 0) return null
  return (
    <ul
      aria-label={t('title')}
      className={cn('flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted', className)}
    >
      {list.map((r) => {
        const href = hrefOf?.(r.technology.id) ?? null
        const name = r.technology.name
        return (
          <li key={r.id} className="inline-flex items-center gap-1">
            <span>{t(r.label as 'runs_on')}</span>
            {href ? (
              <a href={href} className="font-medium text-link hover:underline">
                {name}
              </a>
            ) : onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(r.technology.id)}
                className="font-medium text-link hover:underline"
              >
                {name}
              </button>
            ) : (
              <span className="font-medium text-foreground/80">{name}</span>
            )}
            {r.versionNote ? <span className="text-muted/80">({r.versionNote})</span> : null}
          </li>
        )
      })}
    </ul>
  )
}

/** 스펙 칩(예: `vCPU ≥ 4`) */
export function SpecChips({
  specs,
  limit,
  className,
}: {
  specs: readonly { display: string }[]
  limit?: number
  className?: string
}) {
  if (specs.length === 0) return null
  const shown = limit ? specs.slice(0, limit) : specs
  const rest = specs.length - shown.length
  return (
    <ul className={cn('flex flex-wrap gap-1', className)}>
      {shown.map((spec) => (
        <li
          key={spec.display}
          className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] font-medium text-foreground/80 tabular-nums"
        >
          {spec.display}
        </li>
      ))}
      {rest > 0 ? <li className="px-1 py-0.5 text-[11px] text-muted">+{rest}</li> : null}
    </ul>
  )
}
