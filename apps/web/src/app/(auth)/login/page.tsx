import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { LoginForm } from '@/features/auth/login-form'
import { safeNext } from '@/shared/lib/safe-next'
import { Card } from '@/shared/ui/card'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const t = await getTranslations('auth')
  const next = safeNext((await searchParams)['next'])
  return (
    <Card className="grid gap-6">
      <header className="grid gap-1">
        <h1 className="text-xl font-semibold text-brand">{t('loginTitle')}</h1>
        <p className="text-sm text-muted">{t('loginLead')}</p>
      </header>
      <LoginForm next={next} />
      <Link href="/signup" className="text-center text-sm text-link underline-offset-4 hover:underline">
        {t('toSignup')}
      </Link>
    </Card>
  )
}
