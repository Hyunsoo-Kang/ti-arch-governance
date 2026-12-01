import { getTranslations } from 'next-intl/server'
import { TemplatesAdmin } from '@/features/compliance/admin/templates-admin'
import { serverApi } from '@/shared/lib/api/server'
import { HERO } from '@/shared/ui/hero-images'
import { getMe } from '../../me'
import { AdminForbidden, AdminHeading } from '../admin-heading'

/** 평가표 관리(T076): 항목·등급 기준값·결재선 틀·버전 이력. 할 일 링크는 `?template=<id>`로 들어온다 */
export default async function ComplianceTemplatesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [me, t, query] = await Promise.all([getMe(), getTranslations('compliance.admin'), searchParams])
  if (!me.permissions.includes('compliance.template.edit')) return <AdminForbidden message={t('forbidden')} />
  const { data: templates } = await (await serverApi()).GET('/api/v1/compliance/templates')
  const template = query['template']
  return (
    <main>
      <AdminHeading
        eyebrow={t('eyebrow')}
        image={HERO.complianceTemplates}
        title={t('title')}
        lead={t('lead')}
      />
      <div className="px-4 pb-12 sm:px-6 lg:px-8">
        <TemplatesAdmin
          initial={templates ?? []}
          {...(typeof template === 'string' ? { initialTemplateId: template } : {})}
        />
      </div>
    </main>
  )
}
