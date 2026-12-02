import { getTranslations } from 'next-intl/server'
import { RequestForm } from '@/features/advisor/request-form'
import { serverApi } from '@/shared/lib/api/server'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../../admin/admin-heading'
import { readableDivisions } from '../readable-divisions'

export default async function NewAdvicePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [t, api, query] = await Promise.all([getTranslations('advisor.new'), serverApi(), searchParams])
  const divisions = await readableDivisions(api)
  // 프로젝트 허브에서 넘어오면 ?project=FIN/NGB로 부문·프로젝트를 미리 고른다(읽을 수 있는 부문일 때만)
  const raw = typeof query['project'] === 'string' ? query['project'] : null
  const project =
    raw && /^[A-Z]+\/[A-Z0-9-]+$/.test(raw) && divisions.some((d) => d.code === raw.split('/')[0])
      ? raw
      : null
  return (
    <main>
      <AdminHeading eyebrow={t('eyebrow')} image={HERO.advisorNew} title={t('title')} lead={t('lead')} />
      <div className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6 lg:px-8">
        <RequestForm divisions={divisions} initialProject={project} />
      </div>
    </main>
  )
}
