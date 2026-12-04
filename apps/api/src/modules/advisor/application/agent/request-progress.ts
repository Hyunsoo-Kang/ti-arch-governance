import { Inject, Injectable, Logger } from '@nestjs/common'
import { Database } from '../../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../../audit/index.js'
import type { RequestStatus } from '../../domain/request.js'
import type { RequestRecord } from '../../domain/request-record.js'
import { RequestStore, type ToolPhase } from '../../infrastructure/request.store.js'
import { ModelFailure } from '../ports.js'
import { RequestNotifier } from '../request-notifier.js'
import type { ToolCallRecord } from '../tools/tool-kit.js'

/** 요청 상태 전이와 그 감사·알림·조사 기록 */
@Injectable()
export class RequestProgress {
  private readonly logger = new Logger('advisor')

  constructor(
    @Inject(RequestStore) private readonly store: RequestStore,
    @Inject(RequestNotifier) private readonly notifier: RequestNotifier,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  startResearch(id: string, from: readonly RequestStatus[]): Promise<boolean> {
    const now = new Date()
    return this.store.move(id, from, 'researching', { groundsAsOf: now, startedAt: now })
  }

  /** 완료 전이·감사·알림을 한 트랜잭션에: 전이만 커밋되고 알림이 빠지면 다시 보낼 길이 없다(전이가 한 번만 성공한다) */
  complete(request: RequestRecord, started: number, after: Record<string, unknown>): Promise<void> {
    return this.db.transaction(async () => {
      if (!(await this.store.move(request.id, ['verifying'], 'completed', { finishedAt: new Date() }))) return
      await this.audit.record({
        action: 'advisor.completed',
        targetType: 'ai_request',
        targetId: request.id,
        actorId: request.requesterId,
        after: { ...after, toolCalls: await this.store.toolCallCount(request.id), ms: Date.now() - started },
      })
      await this.notifier.completed(request.id, request.requesterId, true)
    })
  }

  /** 실패는 요청을 failed로 남기고 다시 던지지 않는다(백그라운드 실행) */
  async fail(request: RequestRecord, error: unknown, started: number): Promise<void> {
    const failure = ModelFailure.of(error)
    this.logger.warn(`AI 요청 ${request.id} 실패: ${failure.kind} ${failure.message}`)
    await this.db.transaction(async () => {
      const moved = await this.store.fail(request.id, failure.kind, { fallbackUsed: failure.fallbackUsed })
      if (!moved) return
      await this.audit.record({
        action: 'advisor.failed',
        targetType: 'ai_request',
        targetId: request.id,
        actorId: request.requesterId,
        after: {
          failure: failure.kind,
          toolCalls: await this.store.toolCallCount(request.id),
          ms: Date.now() - started,
        },
      })
      await this.notifier.completed(request.id, request.requesterId, false)
    })
  }

  /** 도구 호출을 순서대로 기록한다(동시 호출도 seq가 겹치지 않게 한 줄로 잇는다) */
  recorder(requestId: string, phase: ToolPhase): (call: ToolCallRecord) => Promise<void> {
    let next: number | null = null
    let chain = Promise.resolve()
    return (call) => {
      chain = chain.then(async () => {
        next ??= await this.store.toolCallCount(requestId)
        next += 1
        await this.store.addToolCall(requestId, next, phase, call)
      })
      return chain
    }
  }
}
