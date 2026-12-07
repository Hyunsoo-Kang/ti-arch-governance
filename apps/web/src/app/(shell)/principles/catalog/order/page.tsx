import { getTranslations } from 'next-intl/server'
import { CatalogOrder } from '@/features/principles/catalog-order'
import { serverApi } from '@/shared/lib/api/server'
import { AdminForbidden, AdminHeading } from '../../../admin/admin-heading'
import { principleOptions } from '../../principle-options'
import { HERO } from '@/shared/ui/hero-images'

export default async function CatalogOrderPage() {
  const [{ writable }, t, api] = await Promise.all([
    principleOptions(),
    getTranslations('principles.order'),
    serverApi(),
  ])
  if (writable.size === 0) return <AdminForbidden message={t('forbidden')} />
  const { data } = await api.GET('/api/v1/principles/catalog', { params: { query: {} } })
  const areas = (data ?? []).filter((a) => writable.has(a.area))
  return (
    <main className="flex flex-col lg:min-h-[calc(100%-4rem)]">
      <AdminHeading eyebrow={t('eyebrow')} image={HERO.principleOrder} title={t('title')} lead={t('lead')} />
      <div className="flex flex-1 flex-col px-4 pb-16 sm:px-6 lg:px-8">
        <CatalogOrder areas={areas} />
      </div>
    </main>
  )
}
