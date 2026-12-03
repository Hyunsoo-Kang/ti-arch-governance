import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { AuthHeading } from '@/features/auth/auth-heading'
import { LoginForm } from '@/features/auth/login-form'
import { safeNext } from '@/shared/lib/safe-next'
import { routes } from '@/shared/lib/routes'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const t = await getTranslations('auth')
  const next = safeNext((await searchParams)['next'])
  return (
    <>
      <AuthHeading eyebrow={t('loginEyebrow')} title={t('loginTitle')} lead={t('loginLead')} />
      <LoginForm next={next} />
      <p className="mt-8 border-t pt-6 text-center text-sm text-muted">
        {t('toSignupLead')}{' '}
        <Link href={routes.signup()} className="font-bold text-link underline-offset-4 hover:underline">
          {t('toSignupLink')}
        </Link>
      </p>
    </>
  )
}
