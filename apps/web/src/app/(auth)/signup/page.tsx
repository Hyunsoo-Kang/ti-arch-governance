import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { AuthHeading } from '@/features/auth/auth-heading'
import { type OrgOption, SignupForm } from '@/features/auth/signup-form'
import { serverApi } from '@/shared/lib/api/server'
import { safeNext } from '@/shared/lib/safe-next'
import { routes } from '@/shared/lib/routes'

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const t = await getTranslations('auth')
  const next = safeNext((await searchParams)['next'])
  const { data } = await (await serverApi()).GET('/api/v1/org')
  const org: OrgOption[] = data ?? []
  return (
    <>
      <AuthHeading eyebrow={t('signupEyebrow')} title={t('signupTitle')} lead={t('signupLead')} />
      <SignupForm org={org} next={next} />
      <p className="mt-6 border-t pt-5 text-center text-sm text-muted">
        {t('toLoginLead')}{' '}
        <Link href={routes.login()} className="font-bold text-link underline-offset-4 hover:underline">
          {t('toLoginLink')}
        </Link>
      </p>
    </>
  )
}
