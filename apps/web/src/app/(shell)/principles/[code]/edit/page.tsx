import { ArrowUpRight } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { PrincipleEditor } from '@/features/principles/editor/principle-editor'
import { principleRoutes } from '@/features/principles/principle-routes'
import { serverApi } from '@/shared/lib/api/server'
import { Button } from '@/shared/ui/button'
import { AdminHeading } from '../../../admin/admin-heading'
import { principleOptions } from '../../principle-options'
import { HERO } from '@/shared/ui/hero-images'

export default async function EditPrinciplePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query, { writable, divisions }, t] = await Promise.all([
    params,
    searchParams,
    principleOptions(),
    getTranslations('principles.editor'),
  ])
  const api = await serverApi()
  const { data: artifact } = await api.GET('/api/v1/artifacts/{code}', { params: { path: { code } } })
  if (!artifact || artifact.type !== 'PRN') notFound()
  const requested = Number(query['v'])
  const versionNo = Number.isInteger(requested) && requested > 0 ? requested : artifact.latestVersionNo
  const { data: version } = await api.GET('/api/v1/principles/{code}/versions/{versionNo}', {
    params: { path: { code, versionNo } },
  })
  if (!version) notFound()
  return (
    <main>
      <AdminHeading
        eyebrow={version.citation}
        image={HERO.principleEdit}
        title={version.name || t('untitled')}
        lead={t('pageLead')}
        action={
          <Button
            asChild
            variant="outline"
            className="rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20"
          >
            <Link href={principleRoutes.detail(code, version.versionNo)}>
              {t('toDetail')}
              <ArrowUpRight aria-hidden strokeWidth={1.75} className="size-4" />
            </Link>
          </Button>
        }
      />
      <div className="px-4 pb-16 sm:px-6 lg:px-8">
        <PrincipleEditor
          key={`${code}@${versionNo}`}
          initial={version}
          divisions={divisions}
          writable={writable.get(version.area) ?? { common: false, divisions: [] }}
        />
      </div>
    </main>
  )
}
