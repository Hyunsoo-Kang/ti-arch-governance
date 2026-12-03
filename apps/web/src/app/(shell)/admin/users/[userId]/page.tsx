import { Briefcase, Building2, Mail, Smartphone } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { AccountStatus } from '@/features/users/detail/account-status'
import { ProfileCard } from '@/features/users/detail/profile-card'
import { RoleEditor } from '@/features/users/detail/role-editor'
import { UserStatusBadge } from '@/features/users/user-status-badge'
import { serverApi } from '@/shared/lib/api/server'
import { AdminForbidden, AdminHeading } from '../../admin-heading'
import { HERO } from '@/shared/ui/hero-images'

const icon = 'size-4'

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

  const team = `${user.team.orgUnit.name} · ${user.team.name}`
  const rows = [
    { icon: <Mail aria-hidden className={icon} />, label: t('columns.email'), value: user.email },
    { icon: <Building2 aria-hidden className={icon} />, label: t('columns.team'), value: team },
    ...(user.jobTitle
      ? [{ icon: <Briefcase aria-hidden className={icon} />, label: t('jobTitle'), value: user.jobTitle }]
      : []),
    { icon: <Smartphone aria-hidden className={icon} />, label: t('phone'), value: user.phone },
  ]

  return (
    <main>
      <AdminHeading
        image={HERO.userDetail}
        title={user.name}
        eyebrow="USER"
        lead={`${user.email} · ${team}`}
        leading={
          <span
            aria-hidden
            data-initial={user.name.slice(0, 1)}
            className="m-check-pop hidden size-16 shrink-0 place-items-center rounded-full bg-white/15 text-2xl font-black text-white ring-2 ring-white/40 backdrop-blur before:content-[attr(data-initial)] sm:grid"
          />
        }
        action={<UserStatusBadge tone="image" status={user.status} label={t(`status.${user.status}`)} />}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 px-4 pb-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:px-8">
        <RoleEditor user={user} divisions={divisions ?? []} />
        <div className="grid gap-6 lg:sticky lg:top-20">
          <ProfileCard title={t('profile')} rows={rows} />
          <AccountStatus key={user.status} user={user} />
        </div>
      </div>
    </main>
  )
}
