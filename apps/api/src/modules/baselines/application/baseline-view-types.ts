import type { ArchitectArea } from '../../../shared/authz/index.js'
import type { UserRefView, VersionStatus } from '../../artifacts/index.js'
import type { ReviewRequestView } from '../../reviews/index.js'
import type { RelationView } from '../../taxonomy/index.js'
import type { BaselineScope, Level } from '../domain/baseline-body.js'
import type { Origin } from '../domain/effective-items.js'
import type { ReadinessProblem } from '../domain/readiness.js'
import type { CategoryRef, SpecView } from './category-catalog.js'

export type ReferenceState = 'current' | 'superseded' | 'deprecated'

export type TermRef = CategoryRef

export interface ItemView {
  no: number
  technology: { id: string; name: string; aliases: string[]; relations: RelationView[] }
  category: TermRef
  specs: SpecView[]
  minVersion: string | null
  maxVersion: string | null
  versionLabel: string
  level: Level
  sunsetOn: string | null
  sunsetPassed: boolean
  description: string
  replacementNo: number | null
  citation: string
  origin: Origin
  overrides: { citation: string; level: Level; versionLabel: string } | null
  commentCount: number
}

export interface ReferenceView {
  code: string
  versionNo: number
  name: string
  citation: string
  latestVersionNo: number | null
  state: ReferenceState
}

export interface BaselinePermissions {
  edit: boolean
  requestReview: boolean
  manageReview: boolean
  decide: boolean
  revise: boolean
  deprecate: boolean
  comment: boolean
  metadata: boolean
  export: boolean
  clearNeedsReview: boolean
}

export interface BaselineVersionView {
  code: string
  area: ArchitectArea
  versionNo: number
  citation: string
  status: VersionStatus
  name: string
  overview: string
  scope: BaselineScope
  items: ItemView[]
  grounds: ReferenceView[]
  base: ReferenceView | null
  problems: ReadinessProblem[]
  needsReview: boolean
  needsReviewCauses: string[]
  latestApprovedVersionNo: number | null
  author: UserRefView
  editors: UserRefView[]
  approvedAt: string | null
  createdAt: string
  reviewRequest: ReviewRequestView | null
  unresolvedComments: number
  etag: string
  permissions: BaselinePermissions
}
