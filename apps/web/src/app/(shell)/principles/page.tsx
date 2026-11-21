import { BookOpenText, Plus } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { filtersFrom } from '@/features/principles/principle-filters'
import { PrincipleList } from '@/features/principles/principle-list'
import { Button } from '@/shared/ui/button'
import { AdminHeading } from '../admin/admin-heading'
import { principleOptions } from './principle-options'

export default async function PrinciplesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ me, divisions }, query, t] = await Promise.all([
    principleOptions(),
    searchParams,
    getTranslations('principles.list'),
  ])
  return (
    <main>
      <AdminHeading
        eyebrow={t('eyebrow')}
        image="/images/kv-data.jpg"
        title={t('title')}
        lead={t('lead')}
        action={
          <div className="flex gap-2">
            <Button
              asChild
              variant="outline"
              className="rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20"
            >
              <Link href="/principles/catalog">
                <BookOpenText aria-hidden className="size-4" />
                {t('catalog')}
              </Link>
            </Button>
            {me.permissions.includes('principle.create') ? (
              <Button asChild className="rounded-full">
                <Link href="/principles/new">
                  <Plus aria-hidden className="size-4" />
                  {t('new')}
                </Link>
              </Button>
            ) : null}
          </div>
        }
      />
      <div className="px-4 pb-10 sm:px-6 lg:px-8">
        <PrincipleList initial={filtersFrom(query)} divisions={divisions} />
      </div>
    </main>
  )
}
