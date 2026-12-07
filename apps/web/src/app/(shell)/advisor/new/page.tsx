import { getTranslations } from 'next-intl/server'
import { type PresalesSource, RequestForm } from '@/features/advisor/request-form'
import { serverApi } from '@/shared/lib/api/server'
import { divisionOfProjectRef, parseProjectRef, projectRefOf } from '@/shared/lib/project-ref'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../../admin/admin-heading'
import { readableDivisions } from '../readable-divisions'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Api = Awaited<ReturnType<typeof serverApi>>
type DivisionOption = Awaited<ReturnType<typeof readableDivisions>>[number]

/**
 * ?basedOn=<id>: 내 완료된 사전영업 권고면 그 범위·현행 시스템을 이어받는다(047).
 * 아니면 조용히 무시한다 — 서버가 basedOnId를 다시 검사하므로 여기서는 미리 채우기만 한다.
 * 요청자 여부는 결과 화면 동작(요청자만 받는 regenerate)으로 판단한다
 */
async function presalesSource(
  api: Api,
  raw: unknown,
  divisions: DivisionOption[],
): Promise<PresalesSource | null> {
  if (typeof raw !== 'string' || !UUID.test(raw)) return null
  const { data } = await api.GET('/api/v1/advisor/requests/{id}', { params: { path: { id: raw } } })
  if (
    !data ||
    data.kind !== 'advice' ||
    data.stage !== 'presales' ||
    data.status !== 'completed' ||
    !data.actions.includes('regenerate')
  )
    return null
  const division = divisions.find((d) => d.code === data.division)?.code ?? null
  return {
    id: data.id,
    displayId: data.displayId,
    divisionCode: division,
    project: division && data.project ? projectRefOf(data.project) : null,
    systems: data.systems.map((s) => ({ id: s.id, name: s.name })),
  }
}

export default async function NewAdvicePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [t, api, query] = await Promise.all([getTranslations('advisor.new'), serverApi(), searchParams])
  const divisions = await readableDivisions(api)
  const presales = await presalesSource(api, query['basedOn'], divisions)
  // 프로젝트 허브에서 넘어오면 ?project=FIN/NGB로 부문·프로젝트를 미리 고른다(읽을 수 있는 부문일 때만)
  const raw = parseProjectRef(query['project'])
  const project = divisions.some((d) => d.code === divisionOfProjectRef(raw)) ? raw : null
  return (
    <main>
      <AdminHeading eyebrow={t('eyebrow')} image={HERO.advisorNew} title={t('title')} lead={t('lead')} />
      <div className="px-4 pb-12 sm:px-6 lg:px-8">
        <RequestForm divisions={divisions} initialProject={project} presales={presales} />
      </div>
    </main>
  )
}
