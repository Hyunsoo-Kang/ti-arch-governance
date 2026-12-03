import { Plus } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { filtersFrom } from '@/features/reviews/review-filters'
import { ReviewList } from '@/features/reviews/review-list'
import { serverApi } from '@/shared/lib/api/server'
import { Button } from '@/shared/ui/button'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../admin/admin-heading'
import { getMe } from '../me'
import { routes } from '@/shared/lib/routes'

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const api = await serverApi()
  const [me, { data: gates }, query, t] = await Promise.all([
    getMe(),
    api.GET('/api/v1/review-gates'),
    searchParams,
    getTranslations('reviews.list'),
  ])
  return (
    <main className="flex flex-col lg:h-[calc(100%-4rem)]">
      <AdminHeading
        eyebrow={t('eyebrow')}
        image={HERO.reviews}
        title={t('title')}
        lead={t('lead')}
        action={
          me.permissions.includes('review.create') ? (
            <Button asChild className="rounded-full">
              <Link href={routes.reviews.create()}>
                <Plus aria-hidden strokeWidth={2} className="size-4" />
                {t('new')}
              </Link>
            </Button>
          ) : null
        }
      />
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-6 sm:px-6 lg:px-8">
        <ReviewList
          initial={filtersFrom(query)}
          gates={(gates ?? []).filter((g) => g.active).map((g) => ({ id: g.id, name: g.name }))}
        />
      </div>
    </main>
  )
}
