import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { type DivisionOption, SignupForm } from '@/features/auth/signup-form'
import { serverApi } from '@/shared/lib/api/server'
import { safeNext } from '@/shared/lib/safe-next'
import { Card } from '@/shared/ui/card'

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
    <Card className="grid gap-6">
      <header className="grid gap-1">
        <h1 className="text-xl font-semibold text-brand">{t('signupTitle')}</h1>
        <p className="text-sm text-muted">{t('signupLead')}</p>
      </header>
      <SignupForm divisions={divisions} next={next} />
      <Link href="/login" className="text-center text-sm text-link underline-offset-4 hover:underline">
        {t('toLogin')}
      </Link>
    </Card>
  )
}
