import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { JudgmentEditor } from '@/features/compliance/judgment-editor'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../../../admin/admin-heading'
import { aiEnabled } from '../../../advisor/ai-status'
import { adrOptions } from '../../../adrs/adr-options'
import { BackToDetail, latestVersion } from '../self-check/editor-route'

/** 판정 편집(006 US2, FR-013~FR-015): 자가 점검은 읽기 전용으로 옆에 둔다 */
export default async function JudgePage({ params }: { params: Promise<{ code: string }> }) {
  const [{ code }, { categories }, t] = await Promise.all([
    params,
    adrOptions(),
    getTranslations('compliance.editor.pages'),
  ])
  const [found, ai] = await Promise.all([latestVersion(code), aiEnabled()])
  if (!found) notFound()
  const { detail, version } = found
  if (!version) redirect(`/compliance/${code}`)
  return (
    <main>
      <AdminHeading
        eyebrow={`${version.code}@v${version.versionNo} · ${t('judgeEyebrow')}`}
        image={HERO.complianceDetail}
        title={version.title}
        lead={[detail.system.name, detail.campaign?.name, t('judgeLead')].filter(Boolean).join(' · ')}
        action={<BackToDetail code={code} label={t('toDetail')} />}
      />
      <div className="px-4 pb-16 sm:px-6 lg:px-8">
        <JudgmentEditor
          key={`${code}@${version.versionNo}`}
          initial={version}
          categories={categories}
          canJudge={detail.permissions?.judge ?? false}
          aiEnabled={ai}
        />
      </div>
    </main>
  )
}
