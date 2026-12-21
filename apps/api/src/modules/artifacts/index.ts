export { ArtifactsModule } from './artifacts.module.js'
export {
  ArtifactKernel,
  type CreateArtifactInput,
  NEEDS_REVIEW,
} from './application/artifact-kernel.service.js'
export {
  ArtifactReader,
  type ReferenceRecord,
  userRef,
  type VersionContent,
} from './application/artifact-reader.js'
export { CommentsService } from './application/comments.service.js'
export {
  COMMENT_POLICIES,
  CommentPolicies,
  type CommentContext,
  type CommentPolicy,
} from './domain/comment-policy.js'
export { PLAIN_TEXT, PlainTextExtractors, stringsIn } from './domain/plain-text.js'
export type { DivisionRefView, UserRefView } from './application/artifact-views.js'
export { LinkDto, UserRefDto } from './presentation/dto/artifact.dto.js'
export { GetVersionQuery } from './application/get-version.query.js'
export { GetLinksQuery } from './application/get-links.query.js'
export { GetArtifactQuery } from './application/get-artifact.query.js'
export { UpdateMetadataHandler } from './application/update-metadata.handler.js'
export { etagOf, type LinkView } from './application/artifact-views.js'
export { normalizeDivisions } from './domain/artifact.js'
export { ListArtifactsQuery } from './application/list-artifacts.query.js'
export { type ApprovedMatch, SearchApprovedQuery } from './application/search-approved.query.js'
export {
  TRANSITION_RULES,
  TransitionRules,
  type TransitionContext,
  type TransitionRule,
} from './domain/transition-rule.js'
export {
  formatCitation,
  formatItemCitation,
  parseCitation,
  parseCode,
  parseItemCitation,
  type ItemCitation,
  type ItemKind,
} from './domain/artifact-code.js'
export {
  EDITABLE_STATUSES,
  isEditableVersion,
  isOpenVersion,
  OPEN_STATUSES,
  VERSION_STATUSES,
  type VersionState,
  type VersionStatus,
} from './domain/version-status.js'
export {
  ArtifactSummaries,
  type ArtifactSummarySource,
  summarizeArtifact,
} from './application/artifact-summary.js'
export { ArtifactProjects } from './application/artifact-projects.js'
export { syncDivisions } from './application/sync-divisions.js'
export { projectRefOf, type ProjectRefView } from './application/artifact-views.js'
export { projectAllowed } from './domain/artifact-project.js'
export { ArtifactSources, SOURCE_CHANGED, type ArtifactSourceView } from './application/artifact-sources.js'
