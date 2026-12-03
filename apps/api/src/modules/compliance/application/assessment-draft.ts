import { createHash } from 'node:crypto'
import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { ArtifactKernel } from '../../artifacts/index.js'
import { type CmpBody, checkBody, summaryOf } from '../domain/cmp-body.js'
import type { SystemRow } from '../infrastructure/prisma-assessment.repository.js'
import type { AssessmentVersionState, EditableAssessment } from './assessment-loader.js'
import { AssessmentGrounds } from './assessment-grounds.js'
import { EvidenceCitations } from './citations.js'
import { type TechnologyChange, Technologies } from './technologies.js'

export function lockOf(ifMatch: string | undefined): number {
  const lock = Number(ifMatch?.replaceAll('"', ''))
  if (!ifMatch || !Number.isInteger(lock)) throw invalidField('If-Match', 'If-Match 헤더가 필요합니다')
  return lock
}

export function checkLock(version: AssessmentVersionState, lock: number): void {
  if (version.lock !== lock)
    throw new DomainError('conflict', '다른 변경이 먼저 저장됨', { data: { etag: `"${version.lock}"` } })
}

export const bodyHash = (body: unknown): string =>
  createHash('sha256').update(JSON.stringify(body)).digest('hex')

/** 편집 가능한 평가 버전 본문 저장: 반려본은 작성 중으로 되돌리고, 근거·증빙 인용을 본문에 맞춘다 */
@Injectable()
export class AssessmentDraft {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(Technologies) private readonly technologies: Technologies,
    @Inject(AssessmentGrounds) private readonly grounds: AssessmentGrounds,
    @Inject(EvidenceCitations) private readonly citations: EvidenceCitations,
  ) {}

  async withTechnologies(
    body: CmpBody,
    change: TechnologyChange | undefined,
    system: SystemRow,
  ): Promise<CmpBody> {
    if (!change) return body
    return this.technologies.reconcile(await this.technologies.apply(body, change), system)
  }

  async save(actor: Subject, ctx: EditableAssessment, next: CmpBody, lock: number): Promise<void> {
    const code = ctx.artifact.snapshot.code
    const checked = checkBody(
      next,
      ctx.templateVersion.items.map((i) => i.no),
    )
    let currentLock = lock
    if (ctx.version.status === 'rejected') {
      await this.kernel.transition(actor, code, ctx.version.versionNo, 'draft')
      currentLock += 1
    }
    await this.kernel.editDraft(
      actor,
      code,
      ctx.version.versionNo,
      currentLock,
      { title: ctx.version.title, summary: summaryOf(checked), body: checked },
      { quiet: true },
    )
    const target = { code, versionNo: ctx.version.versionNo, versionId: ctx.version.id }
    if (JSON.stringify(checked.baselineItems) !== JSON.stringify(ctx.body.baselineItems))
      await this.grounds.sync(actor, target, ctx.templateVersion.items, checked)
    await this.citations.sync(actor, target, checked, ctx.body)
  }
}
