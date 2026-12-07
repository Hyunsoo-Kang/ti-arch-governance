import { Inject, Injectable, Logger } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { AuditRecorder } from '../../audit/index.js'
import { redactDeep, totalRedactions } from '../domain/redaction.js'
import { AiSettingsStore } from '../infrastructure/ai-settings.store.js'
import { DivisionDirectory } from '../infrastructure/division-directory.js'
import { JudgmentStore } from '../infrastructure/judgment.store.js'
import { JUDGE_FEATURE_FLAGS, type JudgeFeature } from './judge-features.js'
import { JUDGE, type Judge, type JudgeInput, type JudgeResult } from './judge.js'
import { TransferPolicy } from './transfer-policy.js'
import { optional } from '../../../shared/errors/missing.js'
import { Database } from '../../../shared/prisma/transaction.js'

export interface GateInput extends JudgeInput {
  /** 판정 상태에 담긴 내용의 부문. 하나라도 외부 전송이 막혀 있으면 판정하지 않는다(FR-002) */
  divisionIds: string[]
  /** 감사·지표에 남길 대상(없으면 기능 이름만) */
  target?: { type: string; id: string }
}

/**
 * 011 보정 판정의 단일 입구(FR-001~FR-004). 키·AI 켬·기능 스위치·부문 외부 전송 통제를 모두 통과할 때만
 * 007 가림을 거친 상태로 판정을 부르고, 호출마다 지표 행과 감사를 남긴다. 판정 실패·거부는 늘 null(기존 동작으로 넘어감).
 */
@Injectable()
export class JudgeGate {
  private readonly logger = new Logger('judge')

  constructor(
    @Inject(JUDGE) private readonly judge: Judge,
    @Inject(AiSettingsStore) private readonly settings: AiSettingsStore,
    @Inject(DivisionDirectory) private readonly divisions: DivisionDirectory,
    @Inject(JudgmentStore) private readonly judgments: JudgmentStore,
    @Inject(TransferPolicy) private readonly transfer: TransferPolicy,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  /** 키가 있어 판정을 부를 수 있는가(설정 화면 표시) */
  available(): boolean {
    return this.judge.available()
  }

  async run(actor: Subject, feature: JudgeFeature, input: GateInput): Promise<JudgeResult | null> {
    try {
      if (!this.judge.available() || Object.keys(input.questions).length === 0) return null
      const settings = await this.settings.read()
      if (!settings.enabled || !settings[JUDGE_FEATURE_FLAGS[feature]]) return null
      const [codes, gate] = await Promise.all([
        this.divisions.codesOf(input.divisionIds),
        this.transfer.load(),
      ])
      if (gate.blocked(codes)) return null
      const state = redactDeep(input.state)
      const questions = redactDeep(input.questions)
      const started = Date.now()
      const result = await optional(
        this.judge.judge({ state: state.value, questions: questions.value, purpose: input.purpose }),
        this.logger,
        `${feature} 판정`,
      )
      // 판정은 이미 끝났다: 기록 실패로 판정 결과까지 버려 본 흐름(기존 동작)을 바꾸지 않는다
      await this.record(actor, feature, input, result, result?.latencyMs ?? Date.now() - started, {
        redactions: totalRedactions(state.redactions) + totalRedactions(questions.redactions),
        divisions: codes,
      }).catch((error: unknown) => this.logger.warn(`판정 ${feature} 기록 실패: ${String(error)}`))
      return result
    } catch (error) {
      this.logger.warn(`판정 ${feature} 건너뜀: ${String(error)}`)
      return null
    }
  }

  private async record(
    actor: Subject,
    feature: JudgeFeature,
    input: GateInput,
    result: JudgeResult | null,
    latencyMs: number,
    extra: { redactions: number; divisions: string[] },
  ): Promise<void> {
    const row = {
      feature,
      purpose: input.purpose,
      actorId: actor.userId,
      targetType: input.target?.type ?? null,
      targetId: input.target?.id ?? null,
      ok: result !== null,
      model: result?.model.slice(0, 80) ?? null,
      questions: Object.keys(input.questions).length,
      latencyMs: Math.round(latencyMs),
      inputTokens: result?.inputTokens ?? 0,
    }
    await this.db.transaction(async () => {
      await this.judgments.record(row)
      // 판정 상태(원문)는 감사에 넣지 않는다: 용도·크기·결과 여부만
      await this.audit.record({
        action: 'advisor.judged',
        targetType: row.targetType ?? 'ai_judgment',
        targetId: row.targetId,
        actorId: actor.userId,
        after: {
          feature,
          purpose: row.purpose,
          ok: row.ok,
          model: row.model,
          questions: row.questions,
          latencyMs: row.latencyMs,
          inputTokens: row.inputTokens,
          redactions: extra.redactions,
          divisions: extra.divisions,
        },
      })
    })
  }
}
