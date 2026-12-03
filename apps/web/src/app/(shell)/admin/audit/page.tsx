import { getTranslations } from 'next-intl/server'
import { KINDS, type Kind, PERIODS, type Period } from '@/features/audit/audit-period'
import { AuditTable } from '@/features/audit/audit-table'
import { getMe } from '../../me'
import { AdminForbidden, AdminHeading } from '../admin-heading'
import { HERO } from '@/shared/ui/hero-images'
import { firstParam } from '@/shared/lib/search-params'

type Search = Promise<Record<string, string | string[] | undefined>>

const one = (value: string | string[] | undefined) => firstParam(value) ?? ''

export default async function AuditPage({ searchParams }: { searchParams: Search }) {
  const [me, params, t] = await Promise.all([getMe(), searchParams, getTranslations('audit')])
  if (!me.permissions.includes('audit.read')) return <AdminForbidden message={t('forbidden')} />
  const period = (PERIODS as readonly string[]).includes(one(params['period']))
    ? (one(params['period']) as Period)
    : 'week'
  const kind = (KINDS as readonly string[]).includes(one(params['kind']))
    ? (one(params['kind']) as Kind)
    : 'all'

  return (
    <main className="flex flex-col lg:h-[calc(100%-4rem)]">
      <AdminHeading eyebrow="AUDIT" image={HERO.audit} title={t('title')} lead={t('lead')} />
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-6 sm:px-6 lg:px-8">
        <AuditTable
          initialPeriod={period}
          initialKind={kind}
          initialActor={one(params['actor']).slice(0, 100)}
        />
      </div>
    </main>
  )
}
