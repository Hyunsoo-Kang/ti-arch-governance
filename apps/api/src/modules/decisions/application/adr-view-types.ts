import type { ArchitectArea, DivisionCode } from '../../../shared/authz/index.js'
import type { UserRefView, VersionStatus } from '../../artifacts/index.js'
import type { ReviewRequestView } from '../../reviews/index.js'
import type { AdrBody, AdrScope } from '../domain/adr-body.js'
import type { AdrProblem } from '../domain/readiness.js'

export interface Ref {
  id: string
  name: string
}

export type GroundState = 'current' | 'superseded' | 'deprecated'

export interface GroundView {
  citation: string
  kind: 'principle' | 'baseline-item'
  code: string
  versionNo: number
  itemNo: number | null
  name: string
  technology: string | null
  level: string | null
  state: GroundState
  latestVersionNo: number | null
}

export type SupersedeStatus = 'superseded_by' | 'deprecated' | 'approved' | 'draft'

export interface SupersedeView {
  code: string
  versionNo: number
  title: string
  status: SupersedeStatus
}

export interface ConflictView {
  technology: Ref
  citation: string
  level: 'prohibited' | 'sunset'
  versionLabel: string
  division: DivisionCode
  requirement: string
  /** 이 어긋남이 만드는 검토자 요건 키(후보 meets와 같은 값) */
  requirementKey: string
}

export type DisplayStatus = VersionStatus | 'proposal' | 'superseded_by'

export interface AdrPermissions {
  edit: boolean
  requestReview: boolean
  takeover: boolean
  returnProposal: boolean
  manageReview: boolean
  decide: boolean
  revise: boolean
  supersede: boolean
  deprecate: boolean
  comment: boolean
  metadata: boolean
  export: boolean
  clearNeedsReview: boolean
}

export interface ExceptionSnapshotView {
  reason: string
  conflicts: { citation: string; technology: string; level: string; division: string }[]
}

export interface AdrVersionView {
  code: string
  versionNo: number
  citation: string
  status: VersionStatus
  displayStatus: DisplayStatus
  proposal: boolean
  area: ArchitectArea
  title: string
  scope: AdrScope
  context: string
  drivers: string[]
  options: AdrBody['options']
  decision: { optionNo: number; optionName: string; rationale: string } | null
  consequences: AdrBody['consequences']
  technologies: Ref[]
  systems: Ref[]
  grounds: GroundView[]
  supersedes: SupersedeView[]
  supersededBy: { code: string; title: string } | null
  exception: ExceptionSnapshotView | null
  conformance: ConflictView[]
  problems: AdrProblem[]
  needsReview: boolean
  needsReviewCauses: string[]
  latestApprovedVersionNo: number | null
  owner: UserRefView
  author: UserRefView
  editors: UserRefView[]
  approvedAt: string | null
  createdAt: string
  reviewRequest: ReviewRequestView | null
  unresolvedComments: number
  etag: string
  permissions: AdrPermissions
}
