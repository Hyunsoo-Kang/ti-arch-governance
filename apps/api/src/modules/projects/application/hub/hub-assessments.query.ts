import type { Subject } from '../../../../shared/authz/index.js'
import type { Database } from '../../../../shared/prisma/transaction.js'
import { isoDay } from '../../../../shared/time/date.js'
import type { HubAction, HubAssessment, HubException } from './hub-data.js'
import { firstDivision, shownVersion } from './progress-access.js'

const CLOSED_ACTION_STATUSES: ReadonlySet<string> = new Set(['closed', 'resolved'])

async function assessmentRows(db: Database, systemIds: readonly string[]) {
  return db.client.artifact.findMany({
    where: {
      type: 'CMP',
      complianceAssessment: { systemId: { in: [...systemIds] }, discardedAt: null },
    },
    select: {
      code: true,
      authorId: true,
      ownerId: true,
      approvedVersionNo: true,
      createdAt: true,
      updatedAt: true,
      divisions: { select: { division: { select: { code: true } } } },
      versions: {
        orderBy: { versionNo: 'asc' },
        select: {
          id: true,
          versionNo: true,
          status: true,
          title: true,
          approvedAt: true,
          participants: { select: { userId: true } },
          complianceVersion: {
            select: {
              grade: true,
              rate: true,
              judgments: { where: { value: 'noncompliant' }, select: { itemKey: true } },
            },
          },
        },
      },
      complianceAssessment: {
        select: {
          systemId: true,
          discardedAt: true,
          system: { select: { id: true, name: true } },
          exceptions: {
            select: {
              versionId: true,
              itemKey: true,
              kind: true,
              adrArtifactId: true,
              expiresOn: true,
              expiredAt: true,
            },
          },
          actions: {
            select: { no: true, title: true, status: true, dueOn: true, createdAt: true },
            orderBy: { no: 'asc' },
          },
        },
      },
    },
  })
}
type AssessmentRow = Awaited<ReturnType<typeof assessmentRows>>[number]
type Assessment = NonNullable<AssessmentRow['complianceAssessment']>

async function adrCodesOf(db: Database, rows: readonly AssessmentRow[]): Promise<Map<string, string>> {
  const adrIds = [
    ...new Set(
      rows.flatMap((r) => r.complianceAssessment?.exceptions.flatMap((e) => e.adrArtifactId ?? []) ?? []),
    ),
  ]
  const adrs = await db.client.artifact.findMany({
    where: { id: { in: adrIds } },
    select: { id: true, code: true },
  })
  return new Map(adrs.map((a) => [a.id, a.code]))
}

function actionsOf(code: string, a: Assessment, progressOnly: boolean): HubAction[] {
  return a.actions.map((x) => ({
    ref: `${code} #${x.no}`,
    no: x.no,
    title: progressOnly ? null : x.title,
    status: x.status,
    open: !CLOSED_ACTION_STATUSES.has(x.status),
    dueOn: isoDay(x.dueOn),
    createdAt: x.createdAt.toISOString(),
  }))
}

function exceptionsOf(
  code: string,
  a: Assessment,
  approvedVersionId: string | undefined,
  adrCodes: ReadonlyMap<string, string>,
): HubException[] {
  return a.exceptions
    .filter((e) => e.versionId === approvedVersionId)
    .map((e) => ({
      ref: `${code} ${e.itemKey}`,
      itemKey: e.itemKey,
      kind: e.kind,
      adrCode: e.adrArtifactId ? (adrCodes.get(e.adrArtifactId) ?? null) : null,
      expiresOn: isoDay(e.expiresOn),
      expired: e.expiredAt !== null,
    }))
}

function toHubAssessment(
  actor: Subject,
  row: AssessmentRow,
  adrCodes: ReadonlyMap<string, string>,
): HubAssessment | null {
  const a = row.complianceAssessment
  if (!a) return null
  const shown = shownVersion(actor, 'CMP', {
    authorId: row.authorId,
    ownerId: row.ownerId,
    division: firstDivision(row.divisions),
    versions: row.versions,
    discarded: a.discardedAt !== null,
  })
  if (!shown) return null
  const { version, progressOnly } = shown
  const approved = row.versions.find((v) => v.versionNo === row.approvedVersionNo)
  return {
    code: row.code,
    title: approved?.title ?? version.title,
    systemId: a.systemId,
    system: a.system,
    status: version.status,
    grade: approved?.complianceVersion?.grade ?? null,
    rate: approved?.complianceVersion?.rate ?? null,
    noncompliantItems: approved?.complianceVersion?.judgments.length ?? 0,
    approvedAt: approved?.approvedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    progressOnly,
    actions: actionsOf(row.code, a, progressOnly),
    // 예외 근거(ADR·사유)는 전체 접근만 본다
    exceptions: progressOnly ? [] : exceptionsOf(row.code, a, approved?.id, adrCodes),
  }
}

export async function loadHubAssessments(
  db: Database,
  actor: Subject,
  systemIds: readonly string[],
): Promise<HubAssessment[]> {
  if (systemIds.length === 0) return []
  const rows = await assessmentRows(db, systemIds)
  const adrCodes = await adrCodesOf(db, rows)
  return rows.flatMap((row) => toHubAssessment(actor, row, adrCodes) ?? [])
}
