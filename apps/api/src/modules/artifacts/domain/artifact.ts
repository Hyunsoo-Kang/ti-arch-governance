import { TITLE_MAX } from '@tig/rules'
import { uuid7 } from '../../../shared/ids/uuid7.js'
import type { ArchitectArea, ArtifactType, DivisionCode } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ensureNoStaleReferences, type ReferenceTarget } from './reference.js'
import {
  APPROVING_STATUSES,
  canTransition,
  isOpen,
  SYSTEM_STATUSES,
  type VersionStatus,
} from './version-status.js'

const SUMMARY_MAX = 1000

export interface VersionState {
  id: string
  versionNo: number
  status: VersionStatus
  title: string
  summary: string
  body: unknown
  bodySchema: string
  lock: number
  approvedBy: string | null
  approvedAt: Date | null
  needsReviewSince: Date | null
  supersedesVersionId: string | null
  createdBy: string
  createdAt: Date
  participantIds: string[]
}

export interface ArtifactState {
  id: string
  code: string
  type: ArtifactType
  architectArea: ArchitectArea | null
  divisionCodes: DivisionCode[]
  authorId: string
  ownerId: string
  lifecycle: 'active' | 'deprecated'
  latestVersionNo: number
  approvedVersionNo: number | null
  lock: number
}

export type ArtifactEvent =
  | {
      type: 'ArtifactVersionApproved'
      artifactId: string
      code: string
      versionNo: number
      previousVersionNo: number | null
    }
  | { type: 'ArtifactDeprecated'; artifactId: string; code: string; replacementCode: string | null }

export interface DraftContent {
  title: string
  summary: string
  body: unknown
  bodySchema: string
}

export interface TransitionGuards {
  policy: () => void
  rule: () => void
}

function validateContent(content: Partial<DraftContent>): void {
  const errors: { field: string; message: string }[] = []
  if (content.title !== undefined && (content.title.trim().length < 1 || content.title.length > TITLE_MAX))
    errors.push({ field: 'title', message: `제목은 1~${TITLE_MAX}자` })
  if (content.summary !== undefined && content.summary.length > SUMMARY_MAX)
    errors.push({ field: 'summary', message: `요약은 ${SUMMARY_MAX}자 이하` })
  if (content.bodySchema !== undefined && content.bodySchema.trim().length < 1)
    errors.push({ field: 'bodySchema', message: '본문 스키마가 필요합니다' })
  if (errors.length > 0) throw new DomainError('validation', '산출물 입력 오류', { errors })
}

export function normalizeDivisions(codes: readonly DivisionCode[]): DivisionCode[] {
  const unique = [...new Set(codes)].sort()
  if (unique.length === 0)
    throw new DomainError('validation', '사업부문이 필요합니다', {
      errors: [{ field: 'divisionCodes', message: '사업부문을 하나 이상 고르세요' }],
    })
  if (unique.includes('COMMON') && unique.length > 1)
    throw new DomainError('validation', '전사 공통은 다른 부문과 함께 쓸 수 없습니다', {
      errors: [{ field: 'divisionCodes', message: '전사 공통은 단독으로만 고를 수 있습니다' }],
    })
  return unique
}

export class Artifact {
  private readonly events: ArtifactEvent[] = []
  private divisionsDirty = false
  private readonly changed = new Set<number>()
  private readonly added = new Set<number>()

  private constructor(
    private readonly state: ArtifactState,
    private readonly list: VersionState[],
    readonly isNew: boolean,
  ) {}

  static create(
    input: {
      id?: string
      code: string
      type: ArtifactType
      architectArea: ArchitectArea | null
      divisionCodes: readonly DivisionCode[]
      authorId: string
      ownerId: string
    } & DraftContent,
    now: Date,
  ): Artifact {
    validateContent(input)
    const artifact = new Artifact(
      {
        id: input.id ?? uuid7(),
        code: input.code,
        type: input.type,
        architectArea: input.architectArea,
        divisionCodes: normalizeDivisions(input.divisionCodes),
        authorId: input.authorId,
        ownerId: input.ownerId,
        lifecycle: 'active',
        latestVersionNo: 1,
        approvedVersionNo: null,
        lock: 0,
      },
      [],
      true,
    )
    artifact.addVersion(input, input.authorId, now)
    return artifact
  }

  static restore(state: ArtifactState, versions: VersionState[]): Artifact {
    return new Artifact(
      { ...state, divisionCodes: [...state.divisionCodes] },
      versions.map((v) => ({ ...v, participantIds: [...v.participantIds] })),
      false,
    )
  }

  get divisionsChanged(): boolean {
    return this.divisionsDirty
  }

  /** 같은 담당자면 false */
  transferOwner(ownerId: string): boolean {
    if (this.state.ownerId === ownerId) return false
    this.state.ownerId = ownerId
    return true
  }

  setDivisions(codes: readonly DivisionCode[]): void {
    const next = normalizeDivisions(codes)
    if (next.join() === this.state.divisionCodes.join()) return
    this.state.divisionCodes = next
    this.divisionsDirty = true
  }

  get snapshot(): Readonly<ArtifactState> {
    return this.state
  }

  get versions(): readonly Readonly<VersionState>[] {
    return this.list
  }

  get searchTitle(): string {
    return this.latest.title
  }

  get approvedTitle(): string | null {
    return this.approved?.title ?? null
  }

  get latest(): Readonly<VersionState> {
    return this.version(this.state.latestVersionNo)
  }

  get approved(): Readonly<VersionState> | null {
    return this.state.approvedVersionNo === null ? null : this.version(this.state.approvedVersionNo)
  }

  get openDraft(): Readonly<VersionState> | null {
    return this.list.find((v) => isOpen(v.status) && v.approvedAt === null) ?? null
  }

  get changedVersions(): readonly Readonly<VersionState>[] {
    return this.list.filter((v) => this.changed.has(v.versionNo) && !this.added.has(v.versionNo))
  }

  get addedVersions(): readonly Readonly<VersionState>[] {
    return this.list.filter((v) => this.added.has(v.versionNo))
  }

  version(versionNo: number): Readonly<VersionState> {
    const found = this.list.find((v) => v.versionNo === versionNo)
    if (!found) throw new DomainError('not-found', '버전 없음')
    return found
  }

  pullEvents(): ArtifactEvent[] {
    return this.events.splice(0)
  }

  /** 초안을 고친다. 반려본을 고치면 초안으로 다시 연다(재검토 요청 전 수정). 다시 열었으면 true */
  editDraft(versionNo: number, expectedLock: number, changes: Partial<DraftContent>): boolean {
    this.ensureActive()
    const version = this.mutable(versionNo)
    if (version.approvedAt) throw new DomainError('immutable-version', '승인된 버전')
    if (version.status !== 'draft' && version.status !== 'rejected')
      throw new DomainError('conflict', '초안·반려본만 수정할 수 있음')
    if (version.lock !== expectedLock) throw new DomainError('conflict', '다른 사용자가 먼저 저장')
    validateContent(changes)
    const reopened = version.status === 'rejected'
    if (reopened) version.status = 'draft'
    Object.assign(version, Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined)))
    this.touch(versionNo)
    return reopened
  }

  /** 이 버전에서 개정을 시작할 수 있는지: 현재 승인본이고 뒤에 열린 초안이 없을 때(화면 권한과 개정 규칙이 같은 판단) */
  isRevisable(versionNo: number): boolean {
    const approved = this.approved
    return (
      approved?.versionNo === versionNo &&
      approved.status === 'approved' &&
      !this.list.some((v) => !v.approvedAt && v.versionNo > versionNo)
    )
  }

  /** 개정: 승인본이 있어야 한다. 열린 초안이 있으면 그것을, 없으면 승인본을 복사한 새 초안을 준다(base: 그 승인본) */
  revise(actorId: string, now: Date): { draft: Readonly<VersionState>; base: Readonly<VersionState> } {
    this.ensureActive()
    const base = this.approved
    if (!base) throw new DomainError('conflict', '승인된 버전이 있어야 개정할 수 있음')
    return { draft: this.openDraft ?? this.addVersion(base, actorId, now), base }
  }

  transition(
    versionNo: number,
    to: VersionStatus,
    context: { actorId: string; references: readonly ReferenceTarget[]; guards: TransitionGuards },
    now: Date,
  ): void {
    this.ensureActive()
    const version = this.mutable(versionNo)
    if (SYSTEM_STATUSES.includes(to)) throw new DomainError('conflict', `${to}는 직접 지정할 수 없음`)
    if (SYSTEM_STATUSES.includes(version.status) || version.approvedAt)
      throw new DomainError('conflict', '승인·대체·폐기된 버전의 상태는 바꿀 수 없음')
    if (version.status === to) throw new DomainError('conflict', '이미 같은 상태')
    if (!canTransition(version.status, to))
      throw new DomainError('conflict', `${version.status} → ${to}로 바꿀 수 없음`)
    const approving = APPROVING_STATUSES.includes(to)
    if (approving) ensureNoStaleReferences(context.references)

    context.guards.policy()
    context.guards.rule()

    version.status = to
    this.touch(versionNo)
    if (approving) this.approve(version, context.actorId, now)
  }

  private approve(version: VersionState, actorId: string, now: Date): void {
    const previous = this.approved
    if (previous) {
      const old = this.mutable(previous.versionNo)
      old.status = 'superseded'
      this.touch(old.versionNo)
      version.supersedesVersionId = old.id
    }
    version.approvedAt = now
    version.approvedBy = actorId
    this.state.approvedVersionNo = version.versionNo
    this.events.push({
      type: 'ArtifactVersionApproved',
      artifactId: this.state.id,
      code: this.state.code,
      versionNo: version.versionNo,
      previousVersionNo: previous?.versionNo ?? null,
    })
  }

  markNeedsReview(versionNo: number, now: Date): boolean {
    const version = this.mutable(versionNo)
    if (version.needsReviewSince) return false
    version.needsReviewSince = now
    this.touch(versionNo)
    return true
  }

  clearNeedsReview(versionNo: number): boolean {
    const version = this.mutable(versionNo)
    if (!version.needsReviewSince) return false
    version.needsReviewSince = null
    this.touch(versionNo)
    return true
  }

  setParticipants(versionNo: number, userIds: readonly string[]): void {
    const version = this.mutable(versionNo)
    version.participantIds = [...new Set(userIds)]
    this.touch(versionNo)
  }

  deprecate(replacementCode: string | null = null): void {
    this.ensureActive()
    this.state.lifecycle = 'deprecated'
    const approved = this.approved
    if (approved) {
      this.mutable(approved.versionNo).status = 'deprecated'
      this.touch(approved.versionNo)
    }
    // 검토 중이던 초안은 검토가 철회된 것이다(검토 요청은 reviews가 같은 트랜잭션에서 닫는다)
    const latest = this.latest
    if (latest.status === 'in_review' && latest.versionNo !== approved?.versionNo) {
      this.mutable(latest.versionNo).status = 'draft'
      this.touch(latest.versionNo)
    }
    this.events.push({
      type: 'ArtifactDeprecated',
      artifactId: this.state.id,
      code: this.state.code,
      replacementCode,
    })
  }

  private addVersion(content: DraftContent, actorId: string, now: Date): Readonly<VersionState> {
    const versionNo = this.list.length === 0 ? 1 : this.state.latestVersionNo + 1
    const version: VersionState = {
      id: uuid7(),
      versionNo,
      status: 'draft',
      title: content.title,
      summary: content.summary,
      body: content.body,
      bodySchema: content.bodySchema,
      lock: 0,
      approvedBy: null,
      approvedAt: null,
      needsReviewSince: null,
      supersedesVersionId: null,
      createdBy: actorId,
      createdAt: now,
      participantIds: [],
    }
    this.list.push(version)
    this.state.latestVersionNo = versionNo
    this.added.add(versionNo)
    return version
  }

  private mutable(versionNo: number): VersionState {
    return this.version(versionNo)
  }

  private touch(versionNo: number): void {
    this.changed.add(versionNo)
  }

  private ensureActive(): void {
    if (this.state.lifecycle === 'deprecated') throw new DomainError('conflict', '폐기된 산출물')
  }
}
