'use client'

import type { Schemas } from '@tig/api-client'
import { BookOpenText, Check, Copy, GitBranch, GitCompareArrows } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { CSSProperties } from 'react'
import { cn } from '@/shared/lib/cn'
import { formatKstDateTime, formatRelative } from '@/shared/lib/datetime'
import { ScopeChips } from '@/shared/ui/scope-chips'
import { AreaBadge, StatusMark } from '../principle-marks'
import { type Density, ROW_CLASS } from './density'
import { routes } from '@/shared/lib/routes'

type Item = Schemas['PrinciplePageDto']['items'][number]

const actionClass =
  'grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-background hover:text-foreground hover:shadow-sm focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none'

export function PrincipleRow({
  item,
  density,
  excerpt,
  inCatalog,
  divisionName,
  copied,
  onCopy,
  rowStyle,
}: {
  item: Item
  density: Density
  excerpt: string | null
  inCatalog: boolean
  divisionName: Record<string, string>
  copied: boolean
  onCopy: (text: string) => void
  rowStyle: CSSProperties | undefined
}) {
  const t = useTranslations('principles.list')
  const tTime = useTranslations('common.time')
  const tc = useTranslations('citation')
  const compact = density === 'compact'
  const citation = `${item.code}@v${item.versionNo}`
  return (
    <tr
      className={cn(
        'relative transition-colors duration-150 hover:bg-surface/70 motion-reduce:transition-none',
        ROW_CLASS[density],
      )}
      style={rowStyle}
    >
      <td className="hidden py-2 pr-2 pl-4 align-middle sm:table-cell">
        <AreaBadge area={item.area} />
      </td>
      <td className="min-w-0 px-4 py-2 align-middle sm:pl-2">
        <div className={cn('flex min-w-0', compact ? 'items-baseline gap-3' : 'flex-col')}>
          <span className="flex min-w-0 shrink-0 items-center gap-2">
            <AreaBadge area={item.area} className="h-5 sm:hidden" />
            <span className="font-mono text-[11px] text-muted">{item.code}</span>
            {item.hasOpenDraft ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-st-review/10 px-1.5 text-[11px] font-semibold text-st-review">
                <GitBranch aria-hidden strokeWidth={2} className="size-3" />
                {t('revising')}
              </span>
            ) : null}
          </span>
          <Link
            href={routes.principles.detail(item.code)}
            className="block min-w-0 truncate text-sm font-semibold text-foreground after:absolute after:inset-0 hover:text-link focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
          >
            {item.name}
          </Link>
          {excerpt ? <span className="mt-0.5 block truncate text-xs text-muted">{excerpt}</span> : null}
        </div>
      </td>
      <td className="hidden px-3 py-2 align-middle lg:table-cell">
        <ScopeChips scope={item.scope} names={divisionName} />
      </td>
      <td className="px-3 py-2 align-middle">
        <StatusMark status={item.status} needsReview={item.needsReview} />
      </td>
      <td className="hidden px-3 py-2 align-middle font-mono text-xs text-muted md:table-cell">
        {t('version', { n: item.versionNo })}
      </td>
      <td className="hidden px-3 py-2 text-right align-middle text-xs text-muted tabular-nums md:table-cell">
        <time dateTime={item.updatedAt} title={formatKstDateTime(item.updatedAt)}>
          {formatRelative(item.updatedAt, tTime)}
        </time>
      </td>
      <td className="hidden py-2 pr-3 pl-1 align-middle sm:table-cell">
        <div className="row-reveal relative z-10 flex justify-end gap-0.5">
          <button
            type="button"
            aria-label={tc('copy', { citation })}
            title={tc('copy', { citation })}
            onClick={() => onCopy(`${citation} ${item.name}`)}
            className={actionClass}
          >
            {copied ? (
              <Check aria-hidden className="m-check-pop size-4 text-st-accepted" />
            ) : (
              <Copy aria-hidden strokeWidth={1.75} className="size-4" />
            )}
          </button>
          {inCatalog ? (
            <Link
              href={routes.principles.catalog({ p: item.code })}
              aria-label={t('actions.catalog', { code: item.code })}
              title={t('actions.catalog', { code: item.code })}
              className={actionClass}
            >
              <BookOpenText aria-hidden strokeWidth={1.75} className="size-4" />
            </Link>
          ) : null}
          {item.versionNo > 1 ? (
            <Link
              href={routes.principles.compare(item.code)}
              aria-label={t('actions.compare', { code: item.code })}
              title={t('actions.compare', { code: item.code })}
              className={actionClass}
            >
              <GitCompareArrows aria-hidden strokeWidth={1.75} className="size-4" />
            </Link>
          ) : null}
        </div>
      </td>
    </tr>
  )
}
