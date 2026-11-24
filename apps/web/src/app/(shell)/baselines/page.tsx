import { LayoutGrid, Plus } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { filtersFrom } from '@/features/baselines/baseline-filters'
import { BaselineList } from '@/features/baselines/baseline-list'
import { Button } from '@/shared/ui/button'
import { AdminHeading } from '../admin/admin-heading'
import { principleOptions } from '../principles/principle-options'
import { HERO } from '@/shared/ui/hero-images'

export default async function BaselinesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ me, divisions }, query, t] = await Promise.all([
    principleOptions(),
    searchParams,
    getTranslations('baselines.list'),
  ])
  return (
    <main className="flex flex-col lg:h-[calc(100%-4rem)]">
      <AdminHeading
        eyebrow={t('eyebrow')}
        image={HERO.baselines}
        title={t('title')}
        lead={t('lead')}
        action={
          <div className="flex gap-2">
            <Button
              asChild
              variant="outline"
              className="rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20"
            >
              <Link href="/baselines/radar">
                <LayoutGrid aria-hidden strokeWidth={1.75} className="size-4" />
                {t('radar')}
              </Link>
            </Button>
            {me.permissions.includes('baseline.create') ? (
              <Button asChild className="rounded-full">
                <Link href="/baselines/new">
                  <Plus aria-hidden strokeWidth={2} className="size-4" />
                  {t('new')}
                </Link>
              </Button>
            ) : null}
          </div>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-6 sm:px-6 lg:px-8">
        <BaselineList initial={filtersFrom(query)} divisions={divisions} />
      </div>
    </main>
  )
}
