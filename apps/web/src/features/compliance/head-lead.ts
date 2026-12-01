import type { Schemas } from '@tig/api-client'

type Detail = Pick<Schemas['AssessmentDetailDto'], 'title' | 'system' | 'campaign'>
type Version = Pick<Schemas['AssessmentVersionDto'], 'title' | 'template'> | undefined
type T = (key: string, values?: Record<string, string | number>) => string

/**
 * 평가 머리 부제. 기본 제목이 이미 "시스템 · 회차"이므로 같은 말을 되풀이하지 않고 평가표·마감을 보인다.
 * 제목을 바꾼 평가는 시스템·회차를 부제로 둔다(서버 컴포넌트에서도 부르므로 'use client' 파일에 두지 않는다).
 */
export function headLead(t: T, detail: Detail, version: Version): string {
  const title = version?.title ?? detail.title
  const where = [detail.system.name, detail.campaign?.name ?? t('adhoc')].join(' · ')
  if (!title.startsWith(detail.system.name)) return where
  return [
    version ? t('template', { name: version.template.name, versionNo: version.template.versionNo }) : null,
    detail.campaign ? t('due', { date: detail.campaign.dueOn }) : t('adhoc'),
  ]
    .filter(Boolean)
    .join(' · ')
}
