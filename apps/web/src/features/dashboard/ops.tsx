import { ScrollText, UserMinus, UserX } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { cn } from '@/shared/lib/cn'
import { Skeleton } from '@/shared/ui/skeleton'
import { CountUp } from './count-up'
import { loadOps } from './load'
import { WidgetError } from './panel'
import { routes, withQuery } from '@/shared/lib/routes'

/**
 * 운영(관리자): 역할 미지정·비활성 사용자, 오늘 감사 이벤트. 권한이 있는 칸만 보인다.
 */
export async function OpsPanel({
  canUsers,
  canAudit,
  since,
}: {
  canUsers: boolean
  canAudit: boolean
  /** 오늘(KST) 자정, ISO */
  since: string
}) {
  const [t, ops] = await Promise.all([
    getTranslations('home.dashboard.ops'),
    loadOps(canUsers, canAudit, since),
  ])
  if (!ops) return <WidgetError message={t('error')} />
  const cells = [
    ...(canUsers
      ? [
          {
            key: 'unassigned',
            href: withQuery(routes.admin.users(), { filter: 'unassigned' }),
            icon: UserMinus,
            value: ops.unassigned,
            tone: (ops.unassigned ?? 0) > 0 ? 'text-st-needs' : 'text-muted',
          },
          {
            key: 'inactive',
            href: withQuery(routes.admin.users(), { filter: 'inactive' }),
            icon: UserX,
            value: ops.inactive,
            tone: 'text-muted',
          },
        ]
      : []),
    ...(canAudit
      ? [
          {
            key: 'audit',
            href: routes.admin.audit(),
            icon: ScrollText,
            value: ops.audit,
            tone: 'text-st-review',
          },
        ]
      : []),
  ]
  return (
    <ul className="grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]">
      {cells.map(({ key, href, icon: Icon, value, tone }) => (
        <li key={key}>
          <Link
            href={href}
            className="flex h-full items-center gap-2.5 rounded-lg bg-background px-2.5 py-2 transition-colors hover:bg-surface-2"
          >
            <span className={cn('grid size-8 shrink-0 place-items-center rounded-md bg-surface-2', tone)}>
              <Icon aria-hidden className="size-4" />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-[11px] leading-snug font-bold break-keep text-muted">{t(key)}</span>
              <span className="text-lg leading-tight font-black text-brand">
                {value === null ? '—' : <CountUp value={value} />}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function OpsSkeleton() {
  return (
    <div aria-hidden className="grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]">
      {[0, 1, 2].map((i) => (
        <span key={i} className="flex items-center gap-2.5 rounded-lg bg-background px-2.5 py-2">
          <Skeleton className="size-8 shrink-0 rounded-md" />
          <span className="flex flex-col gap-1.5">
            <Skeleton className="h-2.5 w-[64px] opacity-60" />
            <Skeleton className="h-4 w-[28px]" />
          </span>
        </span>
      ))}
    </div>
  )
}
