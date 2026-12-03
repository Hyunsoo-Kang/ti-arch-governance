import {
  authorize,
  type DivisionCode,
  isRequestedStatus,
  seesReviewProgressOnly,
  type Subject,
} from '../../../../shared/authz/index.js'

export type ProgressType = 'REV' | 'CMP'
export type Access = 'full' | 'progress'

interface VersionAccessRow {
  versionNo: number
  status: string
  approvedAt: Date | null
  participants: { userId: string }[]
}

export interface AccessSource<V extends VersionAccessRow> {
  authorId: string
  ownerId: string
  division: DivisionCode
  versions: V[]
  discarded: boolean
}

export interface Shown<V> {
  access: Access
  version: V
  progressOnly: boolean
}

export function firstDivision(divisions: readonly { division: { code: string } }[]): DivisionCode {
  return (divisions[0]?.division.code ?? 'COMMON') as DivisionCode
}

function readsVersion<V extends VersionAccessRow>(
  actor: Subject,
  type: ProgressType,
  source: AccessSource<V>,
  version: V,
): boolean {
  return authorize(actor, 'artifact.read', {
    type,
    architectArea: null,
    divisionCodes: [source.division],
    authorId: source.authorId,
    ownerId: source.ownerId,
    participantIds: version.participants.map((p) => p.userId),
    approved: version.approvedAt !== null,
  })
}

/** 리뷰·평가 접근(005 FR-031, 006 FR-041): 커널 열람 → 전체, 아니면 그 부문 영업이고 결재 요청된 것만 진행 모양 */
function accessOf<V extends VersionAccessRow>(
  actor: Subject,
  type: ProgressType,
  source: AccessSource<V>,
): Access | null {
  if (source.versions.some((v) => readsVersion(actor, type, source, v))) return 'full'
  const requested = source.versions.some((v) => isRequestedStatus(v.status))
  return !source.discarded && requested && seesReviewProgressOnly(actor, [source.division])
    ? 'progress'
    : null
}

/** 보이는 버전 가운데 마지막(전체 접근) 또는 결재 요청된 마지막 버전(진행 접근) */
export function shownVersion<V extends VersionAccessRow>(
  actor: Subject,
  type: ProgressType,
  source: AccessSource<V>,
): Shown<V> | null {
  const access = accessOf(actor, type, source)
  if (!access) return null
  const visible =
    access === 'progress'
      ? source.versions.filter((v) => isRequestedStatus(v.status))
      : source.versions.filter((v) => readsVersion(actor, type, source, v))
  const version = visible.at(-1)
  return version ? { access, version, progressOnly: access === 'progress' } : null
}
