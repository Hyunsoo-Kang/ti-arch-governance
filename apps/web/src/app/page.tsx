import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { LogoutButton } from '@/features/auth/logout-button'
import { serverApi } from '@/shared/lib/api/server'
import { Alert } from '@/shared/ui/field'

export default async function HomePage() {
  const { data: me, response } = await (await serverApi()).GET('/api/v1/me')
  if (response.status === 401 || !me) redirect('/login')
  const t = await getTranslations()
  const roles = me.roles.map((r) =>
    [t(`role.${r.role}`), r.architectArea, r.division?.name].filter(Boolean).join(' · '),
  )
  return (
    <main className="mx-auto grid max-w-3xl gap-6 px-4 py-10">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-brand">{t('home.welcome', { name: me.name })}</h1>
          <p className="text-sm text-muted">
            {me.signupDivision.name} · {me.department} ·{' '}
            {roles.length > 0 ? roles.join(', ') : t('home.noRoles')}
          </p>
        </div>
        <LogoutButton />
      </header>
      {me.unassigned ? <Alert>{t('home.unassigned')}</Alert> : null}
    </main>
  )
}
