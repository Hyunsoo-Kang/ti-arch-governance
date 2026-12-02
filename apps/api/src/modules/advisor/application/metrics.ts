import { Inject, Injectable } from '@nestjs/common'
import { authorizeAdmin, hasRole, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'

const KST = 9 * 3_600_000

/** 품질 지표(US6, FR-022): 원문 없이 집계만. 집계 테이블 없이 요청 행에서 바로 센다 */
@Injectable()
export class AdvisorMetrics {
  constructor(@Inject(Database) private readonly db: Database) {}

  async summary(actor: Subject, range: { from: string; to: string }) {
    if (!authorizeAdmin(actor, 'ai.manage') && !hasRole(actor, 'architect'))
      throw new DomainError('forbidden', '지표는 관리자·아키텍트만')
    const from = new Date(new Date(`${range.from}T00:00:00Z`).getTime() - KST)
    const to = new Date(new Date(`${range.to}T00:00:00Z`).getTime() - KST + 86_400_000)
    if (!(from < to))
      throw new DomainError('validation', '기간 오류', {
        errors: [{ field: 'from', message: '시작일이 종료일보다 늦습니다' }],
      })
    const rows = await this.db.client.aiRequest.findMany({
      where: { createdAt: { gte: from, lt: to } },
      select: {
        kind: true,
        status: true,
        provider: true,
        fallbackUsed: true,
        feedback: true,
        createdAt: true,
        advice: { select: { citationTotal: true, citationVerified: true } },
        _count: { select: { applications: true } },
      },
    })
    const finished = rows.filter((r) => r.status === 'completed' || r.status === 'failed')
    const byProvider = new Map<string, { total: number; failed: number }>()
    for (const r of finished) {
      const key = r.provider ?? 'unknown'
      const cur = byProvider.get(key) ?? { total: 0, failed: 0 }
      cur.total += 1
      if (r.status === 'failed') cur.failed += 1
      byProvider.set(key, cur)
    }
    const advised = rows.filter((r) => r.advice)
    const total = advised.reduce((a, r) => a + (r.advice?.citationTotal ?? 0), 0)
    const verified = advised.reduce((a, r) => a + (r.advice?.citationVerified ?? 0), 0)
    const rated = rows.filter((r) => r.feedback)
    const completedAdvice = rows.filter((r) => r.kind === 'advice' && r.status === 'completed')
    const daily = new Map<string, { requests: number; total: number; verified: number }>()
    for (const r of rows) {
      const day = new Date(r.createdAt.getTime() + KST).toISOString().slice(0, 10)
      const cur = daily.get(day) ?? { requests: 0, total: 0, verified: 0 }
      cur.requests += 1
      cur.total += r.advice?.citationTotal ?? 0
      cur.verified += r.advice?.citationVerified ?? 0
      daily.set(day, cur)
    }
    const turns = await this.db.client.aiChatTurn.findMany({
      where: { createdAt: { gte: from, lt: to } },
      select: { status: true, verifiedRate: true, feedback: true, startedAt: true, finishedAt: true },
    })
    const ended = turns.filter((r) => r.status !== 'streaming')
    const rates = ended.flatMap((r) => (r.verifiedRate === null ? [] : [r.verifiedRate]))
    const timed = ended.flatMap((r) => (r.finishedAt ? [r.finishedAt.getTime() - r.startedAt.getTime()] : []))
    const ratedTurns = turns.filter((r) => r.feedback)
    // 채팅 묶음(008 FR-025): 권고와 따로 센다
    const chat = {
      turns: turns.length,
      completed: turns.filter((r) => r.status === 'completed').length,
      stopped: turns.filter((r) => r.status === 'stopped').length,
      failed: turns.filter((r) => r.status === 'failed').length,
      failureRate: ended.length ? turns.filter((r) => r.status === 'failed').length / ended.length : 0,
      avgVerifiedRate: rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : null,
      avgMs: timed.length ? Math.round(timed.reduce((a, b) => a + b, 0) / timed.length) : null,
      helpfulRate: ratedTurns.length
        ? ratedTurns.filter((r) => r.feedback === 'helpful').length / ratedTurns.length
        : null,
    }
    const surfaces = await this.db.client.aiAdviceSurface.findMany({
      where: { createdAt: { gte: from, lt: to } },
      select: { fallback: true, fallbackReason: true, dropped: true },
    })
    const fallbackByReason: Record<string, number> = {}
    const droppedByReason: Record<string, number> = {}
    for (const row of surfaces) {
      if (row.fallbackReason)
        fallbackByReason[row.fallbackReason] = (fallbackByReason[row.fallbackReason] ?? 0) + 1
      for (const [reason, n] of Object.entries(row.dropped as Record<string, number>))
        droppedByReason[reason] = (droppedByReason[reason] ?? 0) + n
    }
    // AI 배치 묶음(009 FR-017)
    const layout = {
      surfaces: surfaces.length,
      aiLayoutRate: surfaces.length ? surfaces.filter((r) => !r.fallback).length / surfaces.length : null,
      fallbackByReason,
      droppedByReason,
    }
    return {
      judgments: await this.judgments(from, to),
      chat,
      layout,
      requests: rows.length,
      byKind: {
        advice: rows.filter((r) => r.kind === 'advice').length,
        draftCheck: rows.filter((r) => r.kind === 'draft_check').length,
      },
      failureRateByProvider: Object.fromEntries(
        [...byProvider].map(([k, v]) => [k, v.total ? v.failed / v.total : 0]),
      ),
      fallbackRate: finished.length ? finished.filter((r) => r.fallbackUsed).length / finished.length : 0,
      verifiedRate: total ? verified / total : null,
      helpfulRate: rated.length ? rated.filter((r) => r.feedback === 'helpful').length / rated.length : null,
      conversionRate: completedAdvice.length
        ? completedAdvice.filter((r) => r._count.applications > 0).length / completedAdvice.length
        : null,
      daily: [...daily]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, v]) => ({
          date,
          requests: v.requests,
          verifiedRate: v.total ? v.verified / v.total : null,
        })),
    }
  }

  /** 보정 판정 묶음(011 FR-004): 기능별 호출·실패·지연·입력 토큰 */
  private async judgments(from: Date, to: Date) {
    const rows = await this.db.client.aiJudgment.findMany({
      where: { createdAt: { gte: from, lt: to } },
      select: { feature: true, ok: true, latencyMs: true, inputTokens: true },
    })
    const byFeature = JUDGE_FEATURES.map((feature) => {
      const mine = rows.filter((r) => r.feature === feature)
      const ok = mine.filter((r) => r.ok)
      return {
        feature,
        calls: mine.length,
        failed: mine.length - ok.length,
        avgMs: ok.length ? Math.round(ok.reduce((a, r) => a + r.latencyMs, 0) / ok.length) : null,
        p95Ms: p95(ok.map((r) => r.latencyMs)),
        inputTokens: mine.reduce((a, r) => a + r.inputTokens, 0),
      }
    })
    const ok = rows.filter((r) => r.ok)
    return {
      calls: rows.length,
      failureRate: rows.length ? (rows.length - ok.length) / rows.length : 0,
      p95Ms: p95(ok.map((r) => r.latencyMs)),
      inputTokens: rows.reduce((a, r) => a + r.inputTokens, 0),
      byFeature,
    }
  }
}

const JUDGE_FEATURES = ['claims', 'scope', 'adrCheck', 'compliance'] as const

/** 성공한 호출 지연의 95번째 백분위(최근접 순위) */
export function p95(values: readonly number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)] ?? null
}
