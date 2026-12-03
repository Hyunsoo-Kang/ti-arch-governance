import { getTranslations } from 'next-intl/server'
import { EmergencyCodeDialog } from '@/features/users/emergency-code-dialog'
import { UserBrowser } from '@/features/users/user-browser'
import { USER_FILTERS, type UserFilter } from '@/features/users/user-filter'
import { getMe } from '../../me'
import { AdminForbidden, AdminHeading } from '../admin-heading'
import { HERO } from '@/shared/ui/hero-images'
import { firstParam } from '@/shared/lib/search-params'

type Search = Promise<Record<string, string | string[] | undefined>>

const one = (value: string | string[] | undefined) => firstParam(value) ?? ''

export default async function UsersPage({ searchParams }: { searchParams: Search }) {
  const [me, params, t] = await Promise.all([getMe(), searchParams, getTranslations('users')])
  if (!me.permissions.includes('users.manage')) return <AdminForbidden message={t('forbidden')} />
  const raw = one(params['filter'])
  const filter: UserFilter = USER_FILTERS.includes(raw as UserFilter) ? (raw as UserFilter) : 'all'
  const page = Math.max(1, Number.parseInt(one(params['page']), 10) || 1)

  return (
    <main className="flex flex-col lg:h-[calc(100%-4rem)]">
      <AdminHeading image={HERO.users} title={t('title')} lead={t('lead')} action={<EmergencyCodeDialog />} />
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-6 sm:px-6 lg:px-8">
        <UserBrowser initialQ={one(params['q']).slice(0, 100)} initialFilter={filter} initialPage={page} />
      </div>
    </main>
  )
}
