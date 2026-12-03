import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { SelfCheckEditor } from '@/features/compliance/editor/self-check-editor'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../../../admin/admin-heading'
import { adrOptions } from '../../../adrs/adr-options'
import { BackToDetail, latestVersion } from './editor-route'
import { routes } from '@/shared/lib/routes'

export default async function SelfCheckPage({ params }: { params: Promise<{ code: string }> }) {
  const [{ code }, { categories }, t] = await Promise.all([
    params,
    adrOptions(),
    getTranslations('compliance.editor.pages'),
  ])
  const found = await latestVersion(code)
  if (!found) notFound()
  const { detail, version } = found
  if (!version) redirect(routes.compliance.detail(code))
  return (
    <main>
      <AdminHeading
        eyebrow={`${version.code}@v${version.versionNo} · ${t('selfEyebrow')}`}
        image={HERO.complianceDetail}
        title={version.title}
        lead={[detail.system.name, detail.campaign?.name, t('selfLead')].filter(Boolean).join(' · ')}
        action={<BackToDetail code={code} label={t('toDetail')} />}
      />
      <div className="px-4 pb-16 sm:px-6 lg:px-8">
        <SelfCheckEditor
          key={`${code}@${version.versionNo}`}
          initial={version}
          categories={categories}
          canSubmit={detail.permissions?.selfCheck ?? false}
        />
      </div>
    </main>
  )
}
