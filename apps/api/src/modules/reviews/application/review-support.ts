import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, ArtifactType, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { ArtifactKernel, ArtifactReader, formatCitation } from '../../artifacts/index.js'
import { InboxService } from '../../inbox/index.js'
import { ArchitectDirectory } from '../../users/index.js'
import { type ReviewerRequirement, unmetRequirements } from '../domain/reviewer-requirements.js'
import { insideArea } from './area-context.js'
import { activeReviewerIds } from './request-state.js'
import { REVIEW_REPOSITORY, type ReviewRepository, type ReviewRequestRow } from './review.repository.js'
import { type ReviewProfile, ReviewProfiles } from './review-profile.js'

type Loaded = Awaited<ReturnType<ArtifactReader['visible']>>
export type Artifact = Loaded['artifact']
export type Version = Artifact['versions'][number]
export interface Target {
  readonly profile: ReviewProfile
  readonly code: string
  readonly versionNo: number
  readonly artifactId: string
}

export function reviewKind(profile: ReviewProfile, request: ReviewRequestRow): string {
  return request.kind === 'approve' ? profile.kinds.review : profile.kinds.deprecationReview
}

export function turnKind(profile: ReviewProfile): string {
  return profile.kinds.stageTurn ?? profile.kinds.review
}

/** 모든 공개 명령은 영역 표지(insideArea) 안에서 커널을 호출한다(ADR-0020). */
@Injectable()
export class ReviewSupport {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(ArchitectDirectory) private readonly architects: ArchitectDirectory,
    @Inject(ReviewProfiles) private readonly profiles: ReviewProfiles,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(Database) private readonly db: Database,
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
  ) {}

  /**
   * 폐기는 여기 한 곳으로 한다. 폐기된 산출물엔 결정·철회가 막히므로, 다른 버전에 열린 검토 요청이
   * 남으면 영영 닫을 수 없다 — 모든 버전의 열린 요청을 철회로 닫고 검토·결재 차례 할 일을 정리한 뒤 폐기한다.
   */
  async deprecate(
    profile: ReviewProfile,
    actor: Subject,
    artifact: Artifact,
    reason: string,
    replacementCode: string | null,
  ): Promise<void> {
    const now = new Date()
    for (const request of await this.reviews.requests(artifact.versions.map((v) => v.id)))
      if (request.status === 'open') await this.reviews.closeRequest(request.id, 'withdrawn', now)
    await this.completeFor([profile.kinds.review, turnKind(profile)], artifact.snapshot.id)
    await this.kernel.deprecate(actor, artifact.snapshot.code, reason, replacementCode)
  }

  profileOf(type: ArtifactType): ReviewProfile {
    return this.profiles.get(type)
  }

  inArea<T>(type: ArtifactType, command: () => Promise<T>): Promise<T> {
    return insideArea(type, command)
  }

  inTransaction<T>(type: ArtifactType, command: (profile: ReviewProfile) => Promise<T>): Promise<T> {
    const profile = this.profiles.get(type)
    return insideArea(type, () => this.db.transaction(() => command(profile)))
  }

  async load(profile: ReviewProfile, actor: Subject, code: string, versionNo: number) {
    return this.versionOf(profile, await this.reader.visible(actor, code), versionNo)
  }

  /** 읽기 권한을 보지 않는다. 검토자 이탈 처리처럼 대신 결정을 마무리하는 행위자는 그 산출물을 못 볼 수 있다 */
  async loadUnchecked(profile: ReviewProfile, code: string, versionNo: number) {
    return this.versionOf(profile, await this.reader.unchecked(code), versionNo)
  }

  private versionOf(profile: ReviewProfile, { artifact, versions }: Loaded, versionNo: number) {
    if (artifact.snapshot.type !== profile.type) throw new DomainError('not-found', `${profile.noun} 없음`)
    const version = versions.find((v) => v.versionNo === versionNo)
    if (!version) throw new DomainError('not-found', '버전 없음')
    return { artifact, version }
  }

  async areaOf(profile: ReviewProfile, artifact: Artifact): Promise<ArchitectArea> {
    return profile.areaOf
      ? profile.areaOf(artifact.snapshot.id)
      : (artifact.snapshot.architectArea as ArchitectArea)
  }

  async requireEditor(profile: ReviewProfile, actor: Subject, artifact: Artifact): Promise<void> {
    const area = await this.areaOf(profile, artifact)
    if (
      artifact.snapshot.lifecycle !== 'active' ||
      !profile.canEdit(actor, area, artifact.snapshot.divisionCodes)
    )
      throw new DomainError('forbidden', `${profile.noun} 편집 권한 없음`)
  }

  async openRequestOf(version: Version): Promise<ReviewRequestRow> {
    const request = await this.reviews.openRequest(version.id)
    if (!request) throw new DomainError('conflict', '열린 검토 요청이 없음')
    return request
  }

  async activeReviewers(version: Version): Promise<string[]> {
    const request = await this.reviews.openRequest(version.id)
    return request ? activeReviewerIds(request) : []
  }

  async editorsOf(version: Version): Promise<string[] | undefined> {
    return (await this.reviews.editors([version.id])).get(version.id)
  }

  async requirementsOf(
    profile: ReviewProfile,
    version: Version,
    code: string,
  ): Promise<ReviewerRequirement[]> {
    return (await profile.reviewerRequirements?.(version, code)) ?? []
  }

  /** 요건마다 그 요건을 채우는(영역·부문 아키텍트) 사용자 */
  async requirementMembers(requirements: readonly ReviewerRequirement[]): Promise<Map<string, Set<string>>> {
    const members = new Map<string, Set<string>>()
    for (const r of requirements)
      members.set(
        r.key,
        new Set((await this.architects.architects(r.area, r.divisions)).map((a) => a.userId)),
      )
    return members
  }

  async requireRequirements(
    profile: ReviewProfile,
    version: Version,
    code: string,
    reviewerIds: readonly string[],
  ): Promise<void> {
    const requirements = await this.requirementsOf(profile, version, code)
    if (requirements.length === 0) return
    const unmet = unmetRequirements(requirements, reviewerIds, await this.requirementMembers(requirements))
    if (unmet.length > 0)
      throw new DomainError(
        'reviewer-requirement',
        `검토자 요건 부족: ${unmet.map((r) => r.label).join(', ')}`,
        {
          data: { requirements: unmet.map((r) => ({ key: r.key, label: r.label })) },
        },
      )
  }

  async completeFor(kinds: Iterable<string>, artifactId: string, assigneeId?: string): Promise<void> {
    for (const kind of new Set(kinds))
      await this.inbox.completeWorkItems({
        kind,
        sourceArtifactId: artifactId,
        ...(assigneeId === undefined ? {} : { assigneeId }),
      })
  }

  assignStageTurn(target: Target, userId: string, stage: number, total: number): Promise<unknown> {
    const { profile, code, versionNo } = target
    return this.inbox.assign({
      assigneeId: userId,
      kind: turnKind(profile),
      sourceArtifactId: target.artifactId,
      reason: `${profile.noun} 결재 차례 (${stage}/${total} 단계)`,
      title: `${formatCitation(code, versionNo)} 결재 차례입니다 (${stage}/${total} 단계)`,
      link: profile.link(code),
    })
  }

  assignReview(target: Target, userId: string, deprecation: boolean): Promise<unknown> {
    const { profile, code, versionNo } = target
    return this.inbox.assign({
      assigneeId: userId,
      kind: deprecation ? profile.kinds.deprecationReview : profile.kinds.review,
      sourceArtifactId: target.artifactId,
      reason: deprecation ? `${profile.noun} 폐기 검토 요청` : `${profile.noun} 검토 요청`,
      title: `${formatCitation(code, versionNo)} ${deprecation ? '폐기 ' : ''}검토를 요청받았습니다`,
      link: profile.link(code),
    })
  }

  requestReassignment(target: Target, assigneeId: string, reason: string, title: string): Promise<unknown> {
    return this.inbox.assign({
      assigneeId,
      kind: target.profile.kinds.reviewerNeeded,
      sourceArtifactId: target.artifactId,
      reason,
      title: `${formatCitation(target.code, target.versionNo)} ${title}`,
      link: target.profile.link(target.code),
    })
  }
}
