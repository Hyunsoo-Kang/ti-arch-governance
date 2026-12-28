import { Inject, Injectable } from '@nestjs/common'
import {
  authorizeAdmin,
  canManageProject,
  type DivisionCode,
  type Subject,
} from '../../../shared/authz/index.js'
import { orNullIfMissing } from '../../../shared/errors/missing.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ProjectService } from '../../taxonomy/index.js'
import { isAbandoned, isStalled, type RequestKind } from '../domain/request.js'
import type { RequestRecord } from '../domain/request-record.js'
import { RequestStore } from '../infrastructure/request.store.js'
import { RequestProgress } from './agent/request-progress.js'

const notFound = () => new DomainError('not-found', '요청 없음')

/** 요청 접근 판정. 볼 수 없거나 남의 요청이면 없는 것과 같다(존재 비노출) */
/** 볼 수 있는 프로젝트의 제안을 쓸 수 있는지(규칙은 canWriteProposal 설명) */
export function writesProposal(
  actor: Subject,
  project: { division: string; leadArchitectId: string | null; pmId: string | null },
): boolean {
  const division = project.division as DivisionCode
  return (
    actor.active &&
    (canManageProject(actor, division) ||
      project.leadArchitectId === actor.userId ||
      project.pmId === actor.userId ||
      actor.assignments.some((a) => a.role === 'sales' && a.divisionCode === division))
  )
}

@Injectable()
export class RequestAccess {
  constructor(
    @Inject(RequestStore) private readonly store: RequestStore,
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(RequestProgress) private readonly progress: RequestProgress,
  ) {}

  /** 요청자 본인 것만(쓰기 동작). kind를 주면 그 종류만 */
  async owned(actor: Subject, id: string, kind?: RequestKind): Promise<RequestRecord> {
    const request = await this.store.get(id)
    if (!request || request.requesterId !== actor.userId) throw notFound()
    if (kind && request.kind !== kind) throw notFound()
    return request
  }

  /** 열람(data-model §4). 멈춘 실행은 여기서 failed(timeout)로 바꾼다(research R3) — 실패 경로와 같이 감사·알림까지 */
  async visible(actor: Subject, id: string): Promise<RequestRecord> {
    const request = await this.store.get(id)
    if (!request) throw notFound()
    if (!this.canView(actor, request) && !(await this.proposalWriter(actor, request))) throw notFound()
    return this.settle(request)
  }

  private async proposalWriter(actor: Subject, request: RequestRecord): Promise<boolean> {
    return (
      request.kind === 'proposal' && !!request.projectId && this.canWriteProposal(actor, request.projectId)
    )
  }

  private async settle(request: RequestRecord): Promise<RequestRecord> {
    const id = request.id
    const now = new Date()
    if (isAbandoned(request.status, request.lastProgressAt, now)) {
      await this.progress.expireAbandoned({ id }, now)
      return (await this.store.get(id)) ?? request
    }
    if (!isStalled(request.status, request.lastProgressAt, now)) return request
    await this.progress.timeout(request)
    return (await this.store.get(id)) ?? request
  }

  /**
   * 054 제안 초안을 만들고 다시 쓸 수 있는 사람: 프로젝트 문서를 관리하는 사람(관리자·부문 아키텍트·리드·PM)과
   * 그 부문 영업. 제안은 영업과 아키텍트가 같이 다듬으므로 요청자 밖에도 연다.
   */
  async canWriteProposal(actor: Subject, projectId: string): Promise<boolean> {
    if (!actor.active) return false
    const project = await orNullIfMissing(this.projects.get(actor, projectId))
    if (!project) return false
    return writesProposal(actor, {
      division: project.division,
      leadArchitectId: project.leadArchitect?.id ?? null,
      pmId: project.pm?.id ?? null,
    })
  }

  /** 제안 초안 열람·다시 쓰기: 요청자·audit.read, 또는 그 프로젝트의 제안 작성자 */
  async proposal(actor: Subject, id: string): Promise<RequestRecord> {
    const request = await this.store.get(id)
    if (!request || request.kind !== 'proposal' || !request.projectId) throw notFound()
    if (!this.canView(actor, request) && !(await this.proposalWriter(actor, request))) throw notFound()
    return this.settle(request)
  }

  /** 요청자(지금도 그 부문을 읽을 수 있을 때) 또는 audit.read */
  private canView(actor: Subject, request: RequestRecord): boolean {
    if (authorizeAdmin(actor, 'audit.read')) return true
    if (request.requesterId !== actor.userId || !actor.active) return false
    const readable = this.projects.readableDivisions(actor)
    return !request.division || readable === null || readable.includes(request.division.code)
  }
}
