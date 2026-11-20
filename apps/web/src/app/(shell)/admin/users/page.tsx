import { getTranslations } from 'next-intl/server'
import { EmergencyCodeDialog } from '@/features/users/emergency-code-dialog'
import { USER_FILTERS, type UserFilter, UserTable } from '@/features/users/user-table'
import { serverApi } from '@/shared/lib/api/server'
import { AdminForbidden, AdminHeading } from '../admin-heading'

type Search = Promise<Record<string, string | string[] | undefined>>

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? ''

export default async function UsersPage({ searchParams }: { searchParams: Search }) {
  const params = await searchParams
  const q = one(params['q']).slice(0, 100)
  const raw = one(params['filter'])
  const filter: UserFilter = USER_FILTERS.includes(raw as UserFilter) ? (raw as UserFilter) : 'all'
  const cursor = one(params['cursor']) || undefined
  const t = await getTranslations('users')

  const { data, response } = await (
    await serverApi()
  ).GET('/api/v1/users', {
    params: {
      query: {
        ...(q ? { q } : {}),
        ...(filter === 'unassigned' ? { unassigned: true } : {}),
        ...(filter === 'active' || filter === 'inactive' ? { status: filter } : {}),
        ...(cursor ? { cursor } : {}),
      },
    },
  })
  if (response.status === 403 || !data) return <AdminForbidden message={t('forbidden')} />

  return (
    <main className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-8 px-4 py-10 sm:px-6">
      <AdminHeading title={t('title')} lead={t('lead')} action={<EmergencyCodeDialog />} />
      <UserTable
        items={data.items}
        nextCursor={data.nextCursor}
        q={q}
        filter={filter}
        paged={Boolean(cursor)}
      />
    </main>
  )
}
