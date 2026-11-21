import type { DivisionCode } from '../../../shared/authz/index.js'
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

export interface ArtifactSummaryView {
  code: string
  type: string
  architectArea: string | null
  divisions: DivisionRefView[]
  terms: { id: string; scheme: string; code: string; label: string; active: boolean }[]
  tags: { id: string; name: string }[]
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
