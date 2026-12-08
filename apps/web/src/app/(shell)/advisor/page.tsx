import { Plus } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { RequestList } from '@/features/advisor/request-list'
import { routes } from '@/shared/lib/routes'
import { Button } from '@/shared/ui/button'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../admin/admin-heading'

export default async function AdviceHistoryPage() {
  const t = await getTranslations('advisor.list')
  return (
    <main className="flex flex-col lg:h-[calc(100%-4rem)]">
      <AdminHeading
        eyebrow={t('eyebrow')}
        image={HERO.advisor}
        title={t('title')}
        lead={t('lead')}
        action={
          <Button asChild className="rounded-full">
            <Link href={routes.advisor.create()}>
              <Plus aria-hidden strokeWidth={2} className="size-4" />
              {t('new')}
            </Link>
          </Button>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-6 sm:px-6 lg:px-8">
        <RequestList />
      </div>
    </main>
  )
}
