import { Pencil } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { serverApi } from '@/shared/lib/api/server'
import { Button } from '@/shared/ui/button'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { StatusBadge } from '@/shared/ui/status-badge'

const FIELDS = ['statement', 'rationale', 'implications'] as const

export default async function PrinciplePage({ params }: { params: Promise<{ code: string }> }) {
  const [{ code }, t, api] = await Promise.all([params, getTranslations('principles'), serverApi()])
  const { data: artifact } = await api.GET('/api/v1/artifacts/{code}', { params: { path: { code } } })
  if (!artifact || artifact.type !== 'PRN') notFound()
  const versionNo = artifact.approvedVersionNo ?? artifact.latestVersionNo
  const { data: version } = await api.GET('/api/v1/principles/{code}/versions/{versionNo}', {
    params: { path: { code, versionNo } },
  })
  if (!version) notFound()
  return (
    <main className="px-4 pt-8 pb-16 sm:px-6 lg:px-8">
      <article className="mx-auto flex max-w-4xl flex-col gap-8">
        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-sm font-bold text-muted">{version.citation}</span>
            <StatusBadge status={version.status} />
          </div>
          <h1 className="text-3xl font-black text-brand">{version.name}</h1>
          {version.permissions.edit ? (
            <Button asChild variant="outline" size="sm" className="self-start">
              <Link href={`/principles/${code}/edit?v=${version.versionNo}`}>
                <Pencil aria-hidden className="size-4" />
                {t('detail.edit')}
              </Link>
            </Button>
          ) : null}
        </header>
        {FIELDS.map((field) => (
          <section key={field} aria-labelledby={`${field}-title`}>
            <h2 id={`${field}-title`} className="text-sm font-black tracking-wide text-muted">
              {t(`editor.field.${field}.label`)}
            </h2>
            {version[field].trim() ? (
              <Markdown source={version[field]} className="mt-2" />
            ) : (
              <p className="mt-2 text-sm text-muted">{t('detail.emptyField')}</p>
            )}
          </section>
        ))}
      </article>
    </main>
  )
}
