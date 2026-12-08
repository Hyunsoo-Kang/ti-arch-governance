import type { ArtifactType, DivisionCode } from '../../../shared/authz/index.js'
import type { VersionStatus } from '../domain/version-status.js'

export interface UserRefView {
  id: string
  name: string
  active: boolean
}

export interface DivisionRefView {
  id: string
  code: DivisionCode
  name: string
}

/** 007 산출물의 프로젝트(ADR·리뷰만) */
export interface ProjectRefView {
  id: string
  code: string
  name: string
  division: string
  status: 'active' | 'closed'
}

export const projectSelect = {
  id: true,
  code: true,
  name: true,
  status: true,
  division: { select: { code: true } },
} as const

export function projectRefOf(
  row: {
    id: string
    code: string
    name: string
    status: 'active' | 'closed'
    division: { code: string }
  } | null,
): ProjectRefView | null {
  return row
    ? { id: row.id, code: row.code, name: row.name, status: row.status, division: row.division.code }
    : null
}

export interface ArtifactSummaryView {
  code: string
  type: ArtifactType
  architectArea: string | null
  divisions: DivisionRefView[]
  /** 고객사 범위면 그 고객사(053) */
  clients: { id: string; name: string }[]
  terms: { id: string; scheme: string; code: string; label: string; active: boolean }[]
  tags: { id: string; name: string }[]
  project: ProjectRefView | null
  title: string
  status: VersionStatus
  needsReview: boolean
  latestVersionNo: number
  approvedVersionNo: number | null
  updatedAt: string
}

export interface ArtifactDetailView {
  code: string
  type: string
  architectArea: string | null
  divisions: DivisionRefView[]
  author: UserRefView
  owner: UserRefView
  lifecycle: 'active' | 'deprecated'
  latestVersionNo: number
  approvedVersionNo: number | null
  versions: {
    versionNo: number
    status: VersionStatus
    needsReview: boolean
    title: string
    approvedAt: string | null
  }[]
  terms: { id: string; scheme: string; code: string; label: string; active: boolean }[]
  tags: { id: string; name: string }[]
  project: ProjectRefView | null
  readOnly: boolean
  etag: string
}

export interface ArtifactVersionView {
  code: string
  versionNo: number
  citation: string
  status: VersionStatus
  needsReview: boolean
  title: string
  summary: string
  body: unknown
  bodySchema: string
  approvedBy: UserRefView | null
  approvedAt: string | null
  supersedes: string | null
  createdAt: string
}

export interface LinkView {
  citation: string
  title: string | null
  relation: string
  needsReview: boolean
  accessible: boolean
  targetStatus: VersionStatus | null
}

export const etagOf = (lock: number) => `"${lock}"`
