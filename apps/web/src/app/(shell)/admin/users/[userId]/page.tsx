import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { AccountStatus, RoleEditor } from '@/features/users/role-editor'
import { UserStatusBadge } from '@/features/users/user-table'
import { serverApi } from '@/shared/lib/api/server'
import { AdminForbidden, AdminHeading } from '../../admin-heading'

export default async function UserDetailPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params
  const t = await getTranslations('users')
  const client = await serverApi()
  const [{ data: user, response }, { data: divisions }] = await Promise.all([
    client.GET('/api/v1/users/{userId}', { params: { path: { userId } } }),
    client.GET('/api/v1/divisions'),
  ])
  if (response.status === 403) return <AdminForbidden message={t('forbidden')} />
  if (!user) return <AdminForbidden message={t('notFound')} />

  const profile = [
    [t('columns.email'), user.email],
    [t('columns.team'), `${user.team.orgUnit.name} · ${user.team.name}`],
    [t('phone'), user.phone],
  ] as const

  return (
    <main className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-8 px-4 py-10 sm:px-6">
      <Link
        href="/admin/users"
        className="inline-flex w-fit items-center gap-1.5 text-sm font-bold text-link hover:underline"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {t('back')}
      </Link>
      <AdminHeading
        title={user.name}
        lead={user.jobTitle ?? undefined}
        action={<UserStatusBadge status={user.status} label={t(`status.${user.status}`)} />}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <RoleEditor user={user} divisions={divisions ?? []} />
        <div className="grid gap-6">
          <section aria-labelledby="profile-title" className="rounded-2xl border bg-surface p-6 shadow-card">
            <h2 id="profile-title" className="text-lg font-black text-brand">
              {t('profile')}
            </h2>
            <dl className="mt-4 grid gap-3 text-sm">
              {profile.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="font-bold break-all text-foreground">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          <AccountStatus key={user.status} user={user} />
        </div>
      </div>
    </main>
  )
}
