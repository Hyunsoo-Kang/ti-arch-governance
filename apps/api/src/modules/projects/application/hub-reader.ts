import { Inject, Injectable } from '@nestjs/common'
import {
  authorize,
  authorizeAdmin,
  type ArtifactType,
  type DivisionCode,
  seesReviewProgressOnly,
  type Subject,
} from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { summarizeArtifact, summaryInclude } from '../../artifacts/index.js'
import { BaselineConformance } from '../../baselines/index.js'
import type { ProjectView } from '../../taxonomy/index.js'

/**
 * 프로젝트 허브가 읽는 자료(spec FR-003). 각 영역의 열람 규칙을 그대로 적용한다:
 * ADR은 커널 열람 규칙, 리뷰·평가는 전체(full)·진행만(progress, 그 부문에서 영업 역할만)·안 보임으로 나눈다.
 */

/** 영업이 진행 모양으로 보는 리뷰 상태(005 R8) */
const REV_REQUESTED = ['in_review', 'approved', 'rejected', 'superseded']
/** 영업이 진행 모양으로 보는 평가 상태(006 C15) */
const CMP_REQUESTED = ['in_review', 'approved', 'waived', 'rejected', 'superseded']

const day = (d: Date | null): string | null => d?.toISOString().slice(0, 10) ?? null

type Access = 'full' | 'progress' | null

interface VersionAccessRow {
  versionNo: number
  status: string
  approvedAt: Date | null
  participants: { userId: string }[]
}

/** 리뷰·평가 접근(005 FR-031, 006 FR-041): 커널 열람 → 전체, 아니면 그 부문 영업이고 결재 요청된 것만 진행 모양 */
function progressAccess(
  actor: Subject,
  type: Extract<ArtifactType, 'REV' | 'CMP'>,
  source: {
    authorId: string
    ownerId: string
    division: DivisionCode
    versions: VersionAccessRow[]
    discarded: boolean
  },
): Access {
  const full = source.versions.some((v) =>
    authorize(actor, 'artifact.read', {
      type,
      architectArea: null,
      divisionCodes: [source.division],
      authorId: source.authorId,
      ownerId: source.ownerId,
      participantIds: v.participants.map((p) => p.userId),
      approved: v.approvedAt !== null,
    }),
  )
  if (full) return 'full'
  const requested = type === 'REV' ? REV_REQUESTED : CMP_REQUESTED
  return !source.discarded &&
    source.versions.some((v) => requested.includes(v.status)) &&
    seesReviewProgressOnly(actor, [source.division])
    ? 'progress'
    : null
}

/** 보이는 버전 가운데 마지막(전체 접근) 또는 결재 요청된 마지막 버전(진행 접근) */
function shownVersion<V extends VersionAccessRow>(
  actor: Subject,
  access: Exclude<Access, null>,
  type: 'REV' | 'CMP',
  source: { authorId: string; ownerId: string; division: DivisionCode; versions: V[] },
): V | undefined {
  if (access === 'progress') {
    const requested = type === 'REV' ? REV_REQUESTED : CMP_REQUESTED
    return source.versions.filter((v) => requested.includes(v.status)).at(-1)
  }
  return source.versions
    .filter((v) =>
      authorize(actor, 'artifact.read', {
        type,
        architectArea: null,
        divisionCodes: [source.division],
        authorId: source.authorId,
        ownerId: source.ownerId,
        participantIds: v.participants.map((p) => p.userId),
        approved: v.approvedAt !== null,
      }),
    )
    .at(-1)
}

export interface HubAdr {
  projectId: string
  code: string
  title: string
  area: string | null
  /** 보이는 최신 버전 상태, 대체된 현행 결정은 superseded */
  status: string
  needsReview: boolean
  /** 폐기·대체되지 않은 결정 */
  current: boolean
  approvedAt: string | null
  createdAt: string
  updatedAt: string
  technologyIds: string[]
}

export interface HubReview {
  projectId: string
  code: string
  title: string
  gateId: string
  system: { id: string; name: string }
  status: string
  approved: boolean
  result: 'pass' | 'conditional' | null
  resultAt: string | null
  createdAt: string
  progressOnly: boolean
  findings: {
    ref: string
    title: string | null
    severity: string
    status: string
    open: boolean
    dueOn: string | null
  }[]
}

export interface HubAssessment {
  code: string
  title: string
  systemId: string
  system: { id: string; name: string }
  status: string
  grade: 'compliant' | 'partial' | 'noncompliant' | null
  rate: number | null
  noncompliantItems: number
  approvedAt: string | null
  createdAt: string
  updatedAt: string
  progressOnly: boolean
  actions: {
    ref: string
    no: number
    title: string | null
    status: string
    open: boolean
    dueOn: string
    createdAt: string
  }[]
  exceptions: {
    ref: string
    itemKey: string
    kind: 'adr' | 'own'
    adrCode: string | null
    expiresOn: string | null
    expired: boolean
  }[]
}

export interface HubAiRequest {
  projectId: string
  id: string
  kind: 'advice' | 'draft_check'
  status: string
  summary: string
  createdAt: string
}

export interface HubTechnology {
  id: string
  name: string
  level: string | null
  citation: string | null
  sunsetOn: string | null
  adrs: string[]
}

export interface HubGate {
  id: string
  name: string
  sortOrder: number
  skippable: boolean
}

export interface HubData {
  gates: HubGate[]
  adrs: HubAdr[]
  reviews: HubReview[]
  assessments: HubAssessment[]
  aiRequests: HubAiRequest[]
  /** 프로젝트 id → 기술 적합성 */
  technologies: Map<string, HubTechnology[]>
}

const AI_SUMMARY_MAX = 90

@Injectable()
export class ProjectHubReader {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(BaselineConformance) private readonly baselines: BaselineConformance,
  ) {}

  async load(actor: Subject, projects: readonly ProjectView[]): Promise<HubData> {
    const projectIds = projects.map((p) => p.id)
    const systemIds = [...new Set(projects.flatMap((p) => p.systems.map((s) => s.id)))]
    const [gates, adrs, reviews, assessments, aiRequests] = await Promise.all([
      this.gates(projectIds),
      this.adrs(actor, projectIds),
      this.reviews(actor, projectIds),
      this.assessments(actor, systemIds),
      this.aiRequests(actor, projectIds),
    ])
    const technologies = await this.technologies(projects, adrs)
    return { gates, adrs, reviews, assessments, aiRequests, technologies }
  }

  /** 사용 중 게이트 + 이 프로젝트들이 쓰거나 계획한 중지 게이트 */
  private async gates(projectIds: readonly string[]): Promise<HubGate[]> {
    return this.db.client.reviewGate.findMany({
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

  private async adrs(actor: Subject, projectIds: readonly string[]): Promise<HubAdr[]> {
    const rows = await this.db.client.artifact.findMany({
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
    const shown = rows.flatMap((row) => {
      const view = summarizeArtifact(actor, row)
      if (!view || !row.projectId) return []
      const version = row.versions.find((v) => v.versionNo === view.latestVersionNo)
      const approved = row.versions.find((v) => v.versionNo === view.approvedVersionNo)
      const superseded = row.adr?.supersededByArtifactId != null && view.approvedVersionNo !== null
      return [
        {
          row,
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
            technologyIds: [] as string[],
          },
        },
      ]
    })
    const techs = await this.db.client.adrTechnology.findMany({
      where: { versionId: { in: shown.map((s) => s.versionId) } },
      select: { versionId: true, technologyId: true },
    })
    return shown.map(({ adr, versionId }) => ({
      ...adr,
      technologyIds: techs.filter((t) => t.versionId === versionId).map((t) => t.technologyId),
    }))
  }

  private async reviews(actor: Subject, projectIds: readonly string[]): Promise<HubReview[]> {
    const rows = await this.db.client.artifact.findMany({
      where: { type: 'REV', projectId: { in: [...projectIds] }, review: { discardedAt: null } },
      select: {
        code: true,
        authorId: true,
        ownerId: true,
        projectId: true,
        approvedVersionNo: true,
        createdAt: true,
        divisions: { select: { division: { select: { code: true } } } },
        versions: {
          orderBy: { versionNo: 'asc' },
          select: {
            versionNo: true,
            status: true,
            title: true,
            approvedAt: true,
            participants: { select: { userId: true } },
          },
        },
        review: {
          select: {
            gateId: true,
            result: true,
            resultAt: true,
            discardedAt: true,
            system: { select: { id: true, name: true } },
            findings: {
              select: { no: true, title: true, severity: true, status: true, dueOn: true },
              orderBy: { no: 'asc' },
            },
          },
        },
      },
    })
    return rows.flatMap((row): HubReview[] => {
      const review = row.review
      if (!review || !row.projectId) return []
      const source = {
        authorId: row.authorId,
        ownerId: row.ownerId,
        division: (row.divisions[0]?.division.code ?? 'COMMON') as DivisionCode,
        versions: row.versions,
        discarded: review.discardedAt !== null,
      }
      const access = progressAccess(actor, 'REV', source)
      if (!access) return []
      const version = shownVersion(actor, access, 'REV', source)
      if (!version) return []
      const progressOnly = access === 'progress'
      return [
        {
          projectId: row.projectId,
          code: row.code,
          title: version.title,
          gateId: review.gateId,
          system: review.system,
          status: version.status,
          approved: row.approvedVersionNo !== null,
          result: review.result,
          resultAt: review.resultAt?.toISOString() ?? null,
          createdAt: row.createdAt.toISOString(),
          progressOnly,
          findings: review.findings.map((f) => ({
            ref: `${row.code} #${f.no}`,
            title: progressOnly ? null : f.title,
            severity: f.severity,
            status: f.status,
            open: f.status === 'open',
            dueOn: day(f.dueOn),
          })),
        },
      ]
    })
  }

  private async assessments(actor: Subject, systemIds: readonly string[]): Promise<HubAssessment[]> {
    if (systemIds.length === 0) return []
    const rows = await this.db.client.artifact.findMany({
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
    const adrIds = [
      ...new Set(
        rows.flatMap((r) => r.complianceAssessment?.exceptions.flatMap((e) => e.adrArtifactId ?? []) ?? []),
      ),
    ]
    const adrCodes = new Map(
      (
        await this.db.client.artifact.findMany({
          where: { id: { in: adrIds } },
          select: { id: true, code: true },
        })
      ).map((a) => [a.id, a.code]),
    )
    return rows.flatMap((row): HubAssessment[] => {
      const a = row.complianceAssessment
      if (!a) return []
      const source = {
        authorId: row.authorId,
        ownerId: row.ownerId,
        division: (row.divisions[0]?.division.code ?? 'COMMON') as DivisionCode,
        versions: row.versions,
        discarded: a.discardedAt !== null,
      }
      const access = progressAccess(actor, 'CMP', source)
      if (!access) return []
      const version = shownVersion(actor, access, 'CMP', source)
      if (!version) return []
      const progressOnly = access === 'progress'
      const approved = row.versions.find((v) => v.versionNo === row.approvedVersionNo)
      return [
        {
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
          actions: a.actions.map((x) => ({
            ref: `${row.code} #${x.no}`,
            no: x.no,
            title: progressOnly ? null : x.title,
            status: x.status,
            open: x.status !== 'closed' && x.status !== 'resolved',
            dueOn: day(x.dueOn) ?? '',
            createdAt: x.createdAt.toISOString(),
          })),
          // 예외 근거(ADR·사유)는 전체 접근만 본다
          exceptions: progressOnly
            ? []
            : a.exceptions
                .filter((e) => e.versionId === approved?.id)
                .map((e) => ({
                  ref: `${row.code} ${e.itemKey}`,
                  itemKey: e.itemKey,
                  kind: e.kind,
                  adrCode: e.adrArtifactId ? (adrCodes.get(e.adrArtifactId) ?? null) : null,
                  expiresOn: day(e.expiresOn),
                  expired: e.expiredAt !== null,
                })),
        },
      ]
    })
  }

  /** AI 권고 이력은 본인 것만, 감사 권한은 전부(007 FR-020) */
  private async aiRequests(actor: Subject, projectIds: readonly string[]): Promise<HubAiRequest[]> {
    const rows = await this.db.client.aiRequest.findMany({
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
              summary:
                r.requirementText.length > AI_SUMMARY_MAX
                  ? `${r.requirementText.slice(0, AI_SUMMARY_MAX)}…`
                  : r.requirementText,
              createdAt: r.createdAt.toISOString(),
            },
          ]
        : [],
    )
  }

  /** 프로젝트 ADR(현행)이 고른 기술 × 프로젝트 부문의 유효 기준선 수준(spec FR-007) */
  private async technologies(
    projects: readonly ProjectView[],
    adrs: readonly HubAdr[],
  ): Promise<Map<string, HubTechnology[]>> {
    const result = new Map<string, HubTechnology[]>()
    const ids = [...new Set(adrs.filter((a) => a.current).flatMap((a) => a.technologyIds))]
    if (ids.length === 0) return result
    const names = new Map(
      (
        await this.db.client.technology.findMany({
          where: { id: { in: ids } },
          select: { id: true, name: true },
        })
      ).map((t) => [t.id, t.name]),
    )
    const byDivision = new Map<string, Awaited<ReturnType<BaselineConformance['levels']>>>()
    for (const division of new Set(projects.map((p) => p.division))) {
      byDivision.set(
        division,
        await this.baselines.levels({ divisionCode: division as DivisionCode, technologyIds: ids }),
      )
    }
    for (const project of projects) {
      const levels = byDivision.get(project.division)
      const used = new Map<string, string[]>()
      for (const adr of adrs) {
        if (adr.projectId !== project.id || !adr.current) continue
        for (const id of adr.technologyIds) used.set(id, [...(used.get(id) ?? []), adr.code])
      }
      result.set(
        project.id,
        [...used].map(([id, codes]) => {
          const level = levels?.get(id)
          return {
            id,
            name: names.get(id) ?? id,
            level: level?.level ?? null,
            citation: level?.citation ?? null,
            sunsetOn: level?.sunsetOn ?? null,
            adrs: codes,
          }
        }),
      )
    }
    return result
  }
}
