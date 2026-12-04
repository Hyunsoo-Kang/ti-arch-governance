import type { Subject } from '../../../../shared/authz/index.js'
import {
  type ArtifactSummaries,
  type ArtifactSummarySource,
  summarizeArtifact,
} from '../../../artifacts/index.js'
import type { AdrFacts } from '../../../decisions/index.js'
import type { HubAdr } from './hub-data.js'

function toHubAdr(
  actor: Subject,
  row: ArtifactSummarySource,
  supersededIds: ReadonlySet<string>,
): { adr: HubAdr; versionId: string } | null {
  const view = summarizeArtifact(actor, row)
  if (!view || !row.projectId) return null
  const version = row.versions.find((v) => v.versionNo === view.latestVersionNo)
  const approved = row.versions.find((v) => v.versionNo === view.approvedVersionNo)
  const superseded = supersededIds.has(row.id) && view.approvedVersionNo !== null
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

/** 프로젝트의 ADR: 요약·열람 규칙은 산출물 커널, 대체 여부·관련 기술은 decisions 모듈이 낸다 */
export async function loadHubAdrs(
  summaries: ArtifactSummaries,
  adrs: AdrFacts,
  actor: Subject,
  projectIds: readonly string[],
): Promise<HubAdr[]> {
  const rows = await summaries.find({ type: 'ADR', projectIds })
  const supersededIds = await adrs.supersededIds(rows.map((r) => r.id))
  const shown = rows.flatMap((row) => toHubAdr(actor, row, supersededIds) ?? [])
  const techs = await adrs.technologyIds(shown.map((s) => s.versionId))
  return shown.map(({ adr, versionId }) => ({ ...adr, technologyIds: techs.get(versionId) ?? [] }))
}
