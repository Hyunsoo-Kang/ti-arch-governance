import { authorizeAdmin, type Subject } from '../../../../shared/authz/index.js'
import type { Database } from '../../../../shared/prisma/transaction.js'
import type { HubAiRequest } from './hub-data.js'

const AI_SUMMARY_MAX = 90

const summarize = (text: string) =>
  text.length > AI_SUMMARY_MAX ? `${text.slice(0, AI_SUMMARY_MAX)}…` : text

/** AI 권고 이력은 본인 것만, 감사 권한은 전부(007 FR-020) */
export async function loadHubAiRequests(
  db: Database,
  actor: Subject,
  projectIds: readonly string[],
): Promise<HubAiRequest[]> {
  const rows = await db.client.aiRequest.findMany({
    where: {
      projectId: { in: [...projectIds] },
      ...(authorizeAdmin(actor, 'audit.read') ? {} : { requesterId: actor.userId }),
    },
    select: {
      id: true,
      kind: true,
      status: true,
      requirementText: true,
      projectId: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
  })
  return rows.flatMap((r) =>
    r.projectId
      ? [
          {
            projectId: r.projectId,
            id: r.id,
            kind: r.kind,
            status: r.status,
            summary: summarize(r.requirementText),
            createdAt: r.createdAt.toISOString(),
          },
        ]
      : [],
  )
}
