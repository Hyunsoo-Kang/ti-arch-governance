import { ArrowUpRight } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { BaselineEditor } from '@/features/baselines/baseline-editor'
import { serverApi } from '@/shared/lib/api/server'
import { Button } from '@/shared/ui/button'
import { AdminHeading } from '../../../admin/admin-heading'
import { baselineOptions } from '../../baseline-options'
import { HERO } from '@/shared/ui/hero-images'

export default async function EditBaselinePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query, { writable, divisions, categories }, t] = await Promise.all([
    params,
    searchParams,
    baselineOptions(),
    getTranslations('baselines.editor'),
  ])
  const api = await serverApi()
  const { data: artifact } = await api.GET('/api/v1/artifacts/{code}', { params: { path: { code } } })
  if (!artifact || artifact.type !== 'BSL') notFound()
  const requested = Number(query['v'])
  const versionNo = Number.isInteger(requested) && requested > 0 ? requested : artifact.latestVersionNo
  const { data: version } = await api.GET('/api/v1/baselines/{code}/versions/{versionNo}', {
    params: { path: { code, versionNo } },
  })
  if (!version) notFound()
  return (
    <main>
      <AdminHeading
        eyebrow={version.citation}
        image={HERO.baselineEdit}
        title={version.name || t('untitled')}
        lead={t('pageLead')}
        action={
          <Button
            asChild
            variant="outline"
            className="rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20"
          >
            <Link href={`/baselines/${code}?v=${version.versionNo}`}>
              {t('toDetail')}
              <ArrowUpRight aria-hidden strokeWidth={1.75} className="size-4" />
            </Link>
          </Button>
        }
      />
      <div className="px-4 pb-16 sm:px-6 lg:px-8">
        <BaselineEditor
          key={`${code}@${versionNo}`}
          initial={version}
          divisions={divisions}
          categories={categories}
          writable={writable.get(version.area) ?? { common: false, divisions: [] }}
        />
      </div>
    </main>
  )
}
