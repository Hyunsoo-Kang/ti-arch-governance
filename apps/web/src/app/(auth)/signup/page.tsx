import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { AuthHeading } from '@/features/auth/auth-heading'
import { type DivisionOption, SignupForm } from '@/features/auth/signup-form'
import { serverApi } from '@/shared/lib/api/server'
import { safeNext } from '@/shared/lib/safe-next'

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const t = await getTranslations('auth')
  const next = safeNext((await searchParams)['next'])
  const { data } = await (await serverApi()).GET('/api/v1/divisions')
  const divisions: DivisionOption[] = (data ?? []).map((d) => ({ code: d.code, name: d.name }))
  return (
    <>
      <AuthHeading eyebrow="JOIN" title={t('signupTitle')} lead={t('signupLead')} />
      <SignupForm divisions={divisions} next={next} />
      <p className="mt-8 border-t pt-6 text-center text-sm text-muted">
        {t('toLoginLead')}{' '}
        <Link href="/login" className="font-bold text-link underline-offset-4 hover:underline">
          {t('toLoginLink')}
        </Link>
      </p>
    </>
  )
}
