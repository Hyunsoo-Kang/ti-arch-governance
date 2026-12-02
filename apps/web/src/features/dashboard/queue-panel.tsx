import { getTranslations } from 'next-intl/server'
import { loadWorkItems } from './load'
import { WidgetError } from './panel'
import type { DashboardScope } from './scope'
import { toQueue } from './work-buckets'
import { WorkQueue } from './work-queue'

/** 작업 대기열: 할 일을 요청 시각 기준으로 묶어 클라이언트 대기열에 넘긴다 */
export async function QueuePanel({ scope }: { scope: DashboardScope }) {
  const [t, items] = await Promise.all([getTranslations('home.dashboard'), loadWorkItems(scope.division)])
  if (!items) return <WidgetError message={t('error')} />
  return <WorkQueue rows={toQueue(items, scope.now)} />
}
