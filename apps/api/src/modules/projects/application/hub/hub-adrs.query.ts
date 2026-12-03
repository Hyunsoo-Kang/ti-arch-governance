import type { Subject } from '../../../../shared/authz/index.js'
import type { Database } from '../../../../shared/prisma/transaction.js'
import { summarizeArtifact, summaryInclude } from '../../../artifacts/index.js'
import type { HubAdr } from './hub-data.js'

async function adrRows(db: Database, projectIds: readonly string[]) {
  return db.client.artifact.findMany({
    where: { type: 'ADR', projectId: { in: [...projectIds] } },
    include: {
      ...summaryInclude,
      versions: {
        orderBy: { versionNo: 'asc' },
        select: { ...summaryInclude.versions.select, id: true, createdAt: true },
      },
      adr: { select: { supersededByArtifactId: true } },
    },
    orderBy: { updatedAt: 'desc' },
  })
}
type AdrRow = Awaited<ReturnType<typeof adrRows>>[number]

function toHubAdr(actor: Subject, row: AdrRow): { adr: HubAdr; versionId: string } | null {
  const view = summarizeArtifact(actor, row)
  if (!view || !row.projectId) return null
  const version = row.versions.find((v) => v.versionNo === view.latestVersionNo)
  const approved = row.versions.find((v) => v.versionNo === view.approvedVersionNo)
  const superseded = row.adr?.supersededByArtifactId != null && view.approvedVersionNo !== null
  return {
    versionId: version?.id ?? '',
    adr: {
      projectId: row.projectId,
      code: row.code,
      title: view.title,
      area: view.architectArea,
      status: superseded ? 'superseded' : view.status,
      needsReview: view.needsReview,
      current: row.lifecycle === 'active' && !superseded,
      approvedAt: approved?.approvedAt?.toISOString() ?? null,
      createdAt: (row.versions[0]?.createdAt ?? row.createdAt).toISOString(),
      updatedAt: view.updatedAt,
      technologyIds: [],
    },
  }
}

export async function loadHubAdrs(
  db: Database,
  actor: Subject,
  projectIds: readonly string[],
): Promise<HubAdr[]> {
  const shown = (await adrRows(db, projectIds)).flatMap((row) => toHubAdr(actor, row) ?? [])
  const techs = await db.client.adrTechnology.findMany({
    where: { versionId: { in: shown.map((s) => s.versionId) } },
    select: { versionId: true, technologyId: true },
  })
  return shown.map(({ adr, versionId }) => ({
    ...adr,
    technologyIds: techs.filter((t) => t.versionId === versionId).map((t) => t.technologyId),
  }))
}
