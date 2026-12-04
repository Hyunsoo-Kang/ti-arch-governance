import {
  authorize,
  type DivisionCode,
  progressVersionOf,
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

/**
 * 리뷰·평가 접근(005 FR-031, 006 FR-041): 커널 열람 → 읽을 수 있는 마지막 버전 전체, 아니면 영업 진행 규칙
 * (progressVersionOf — 폐기되지 않은 것의 결재 요청된 마지막 버전)
 */
export function shownVersion<V extends VersionAccessRow>(
  actor: Subject,
  type: ProgressType,
  source: AccessSource<V>,
): Shown<V> | null {
  const readable = source.versions.filter((v) => readsVersion(actor, type, source, v)).at(-1)
  if (readable) return { access: 'full', version: readable, progressOnly: false }
  const progress = progressVersionOf(actor, [source.division], source)
  return progress ? { access: 'progress', version: progress, progressOnly: true } : null
}
