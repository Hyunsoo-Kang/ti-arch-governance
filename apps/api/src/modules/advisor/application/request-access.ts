import { Inject, Injectable } from '@nestjs/common'
import { authorizeAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ProjectService } from '../../taxonomy/index.js'
import { isAbandoned, isStalled, type RequestKind } from '../domain/request.js'
import type { RequestRecord } from '../domain/request-record.js'
import { RequestStore } from '../infrastructure/request.store.js'
import { RequestProgress } from './agent/request-progress.js'

const notFound = () => new DomainError('not-found', '요청 없음')

/** 요청 접근 판정. 볼 수 없거나 남의 요청이면 없는 것과 같다(존재 비노출) */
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
    if (!request || !this.canView(actor, request)) throw notFound()
    const now = new Date()
    if (isAbandoned(request.status, request.lastProgressAt, now)) {
      await this.progress.expireAbandoned({ id }, now)
      return (await this.store.get(id)) ?? request
    }
    if (!isStalled(request.status, request.lastProgressAt, now)) return request
    await this.progress.timeout(request)
    return (await this.store.get(id)) ?? request
  }

  /** 요청자(지금도 그 부문을 읽을 수 있을 때) 또는 audit.read */
  private canView(actor: Subject, request: RequestRecord): boolean {
    if (authorizeAdmin(actor, 'audit.read')) return true
    if (request.requesterId !== actor.userId || !actor.active) return false
    const readable = this.projects.readableDivisions(actor)
    return !request.division || readable === null || readable.includes(request.division.code)
  }
}
