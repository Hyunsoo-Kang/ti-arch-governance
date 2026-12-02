import { ArrowUpRight } from 'lucide-react'
import { aiEnabled } from '../../../advisor/ai-status'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { AdrEditorWithAi } from './adr-editor-with-ai'
import { serverApi } from '@/shared/lib/api/server'
import { Button } from '@/shared/ui/button'
import { AdminHeading } from '../../../admin/admin-heading'
import { adrOptions } from '../../adr-options'
import { HERO } from '@/shared/ui/hero-images'

export default async function EditAdrPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query, { writable, proposer, divisions, categories, systemDivisions }, t] =
    await Promise.all([params, searchParams, adrOptions(), getTranslations('adrs.editor')])
  const api = await serverApi()
  const { data: artifact } = await api.GET('/api/v1/artifacts/{code}', { params: { path: { code } } })
  if (!artifact || artifact.type !== 'ADR') notFound()
  const requested = Number(query['v'])
  const versionNo = Number.isInteger(requested) && requested > 0 ? requested : artifact.latestVersionNo
  const { data: version } = await api.GET('/api/v1/adrs/{code}/versions/{versionNo}', {
    params: { path: { code, versionNo } },
  })
  if (!version) notFound()
  return (
    <main>
      <AdminHeading
        eyebrow={version.citation}
        image={HERO.adrEdit}
        title={version.title || t('untitled')}
        lead={t('lead')}
        action={
          <Button
            asChild
            variant="outline"
            className="rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20"
          >
            <Link href={`/adrs/${code}?v=${version.versionNo}`}>
              {t('toDetail')}
              <ArrowUpRight aria-hidden strokeWidth={1.75} className="size-4" />
            </Link>
          </Button>
        }
      />
      <div className="px-4 pb-16 sm:px-6 lg:px-8">
        <AdrEditorWithAi
          aiEnabled={await aiEnabled()}
          key={`${code}@${versionNo}`}
          initial={version}
          divisions={divisions}
          categories={categories}
          systemDivisions={systemDivisions}
          writable={writable.get(version.area) ?? proposer ?? { common: false, divisions: [] }}
        />
      </div>
    </main>
  )
}
