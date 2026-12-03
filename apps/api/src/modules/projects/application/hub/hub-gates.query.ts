import type { Database } from '../../../../shared/prisma/transaction.js'
import type { HubGate } from './hub-data.js'

/** 사용 중 게이트 + 이 프로젝트들이 쓰거나 계획한 중지 게이트 */
export async function loadHubGates(db: Database, projectIds: readonly string[]): Promise<HubGate[]> {
  return db.client.reviewGate.findMany({
    where: {
      OR: [
        { active: true },
        { projectPlans: { some: { projectId: { in: [...projectIds] } } } },
        {
          reviews: {
            some: { discardedAt: null, artifact: { projectId: { in: [...projectIds] } } },
          },
        },
      ],
    },
    select: { id: true, name: true, sortOrder: true, skippable: true },
    orderBy: { sortOrder: 'asc' },
  })
}
