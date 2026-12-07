export const ARTIFACT_ACTIONS = [
  'artifact.read',
  'artifact.write',
  'artifact.review',
  'artifact.metadata',
  'artifact.export',
] as const
export type ArtifactAction = (typeof ARTIFACT_ACTIONS)[number]

export const ADMIN_ACTIONS = [
  'users.manage',
  'taxonomy.manage',
  'audit.read',
  'technology.create',
  'technology.manage',
  'system.create',
  'system.manage',
  'review.gate.manage',
  'review.template.edit',
  'compliance.campaign.manage',
  'compliance.template.edit',
  'project.manage',
  'ai.manage',
  'advisor.gaps.read',
] as const
export type AdminAction = (typeof ADMIN_ACTIONS)[number]

export type ArtifactType = 'PRN' | 'BSL' | 'ADR' | 'REV' | 'CMP'
