import { Pencil } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { CommentThread } from '@/features/comments/comment-thread'
import { RequestReviewButton } from '@/features/principles/request-review-button'
import { ReviewPanel } from '@/features/principles/review-panel'
import { serverApi } from '@/shared/lib/api/server'
import { Button } from '@/shared/ui/button'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { StatusBadge } from '@/shared/ui/status-badge'

const FIELDS = ['statement', 'rationale', 'implications'] as const

export default async function PrinciplePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query, t, api] = await Promise.all([
    params,
    searchParams,
    getTranslations('principles'),
    serverApi(),
  ])
  const [{ data: artifact }, { data: divisions }] = await Promise.all([
    api.GET('/api/v1/artifacts/{code}', { params: { path: { code } } }),
    api.GET('/api/v1/divisions'),
  ])
  if (!artifact || artifact.type !== 'PRN') notFound()
  const requested = Number(query['v'])
  const versionNo =
    Number.isInteger(requested) && requested > 0
      ? requested
      : (artifact.approvedVersionNo ?? artifact.latestVersionNo)
  const { data: version } = await api.GET('/api/v1/principles/{code}/versions/{versionNo}', {
    params: { path: { code, versionNo } },
  })
  if (!version) notFound()
  const divisionNames = Object.fromEntries((divisions ?? []).map((d) => [d.code, d.name]))
  const scopeLabel =
    version.scope.kind === 'common'
      ? t('editor.scope.common')
      : (version.scope.codes ?? []).map((c) => divisionNames[c] ?? c).join(' · ')
  return (
    <main className="px-4 pt-8 pb-16 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <article className="flex min-w-0 flex-col gap-8">
          <header className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-sm font-bold text-muted">{version.citation}</span>
              <StatusBadge status={version.status} />
              <span className="text-xs text-muted">{scopeLabel}</span>
            </div>
            <h1 className="text-3xl font-black text-brand">{version.name}</h1>
            <div className="flex flex-wrap gap-2">
              {version.permissions.edit ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={`/principles/${code}/edit?v=${version.versionNo}`}>
                    <Pencil aria-hidden className="size-4" />
                    {t('detail.edit')}
                  </Link>
                </Button>
              ) : null}
              {version.permissions.requestReview ? (
                <RequestReviewButton version={version} divisionNames={divisionNames} />
              ) : null}
            </div>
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
          <CommentThread code={code} versionNo={version.versionNo} canWrite={version.permissions.comment} />
        </article>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          <ReviewPanel version={version} divisionNames={divisionNames} />
        </aside>
      </div>
    </main>
  )
}
