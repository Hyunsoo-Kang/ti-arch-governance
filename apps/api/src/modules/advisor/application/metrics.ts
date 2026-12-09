import { Inject, Injectable } from '@nestjs/common'
import { authorizeAdmin, hasRole, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { kstDayStartOf, kstToday } from '../../../shared/time/date.js'
import { JUDGE_FEATURES } from './judge-features.js'

const DAY_MS = 86_400_000

interface Period {
  gte: Date
  lt: Date
}

const ratio = (part: number, whole: number): number | null => (whole ? part / whole : null)
const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0)
const average = (values: readonly number[]): number | null =>
  values.length ? sum(values) / values.length : null
const helpfulRate = (rows: readonly { feedback: string | null }[]): number | null => {
  const rated = rows.filter((r) => r.feedback)
  return ratio(rated.filter((r) => r.feedback === 'helpful').length, rated.length)
}

function addCount(counts: Record<string, number>, key: string, n = 1): void {
  counts[key] = (counts[key] ?? 0) + n
}

/** 성공한 호출 지연의 95번째 백분위(최근접 순위) */
export function p95(values: readonly number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)] ?? null
}

/** 품질 지표(US6, FR-022): 원문 없이 집계만. 집계 테이블 없이 요청 행에서 바로 센다 */
@Injectable()
export class AdvisorMetrics {
  constructor(@Inject(Database) private readonly db: Database) {}

  async summary(actor: Subject, range: { from: string; to: string }) {
    if (!authorizeAdmin(actor, 'ai.manage') && !hasRole(actor, 'architect'))
      throw new DomainError('forbidden', '지표는 관리자·아키텍트만')
    const period = periodOf(range)
    const requests = await this.requests(period)
    return {
      judgments: await this.judgments(period),
      chat: await this.chat(period),
      layout: await this.layout(period),
      ...requests,
    }
  }

  private async requests(period: Period) {
    const rows = await this.db.client.aiRequest.findMany({
      where: { createdAt: period },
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
      const cur = byProvider.get(r.provider ?? 'unknown') ?? { total: 0, failed: 0 }
      cur.total += 1
      if (r.status === 'failed') cur.failed += 1
      byProvider.set(r.provider ?? 'unknown', cur)
    }
    const advised = rows.filter((r) => r.advice)
    const total = sum(advised.map((r) => r.advice?.citationTotal ?? 0))
    const verified = sum(advised.map((r) => r.advice?.citationVerified ?? 0))
    const completedAdvice = rows.filter((r) => r.kind === 'advice' && r.status === 'completed')
    return {
      requests: rows.length,
      byKind: {
        advice: rows.filter((r) => r.kind === 'advice').length,
        draftCheck: rows.filter((r) => r.kind === 'draft_check').length,
        proposal: rows.filter((r) => r.kind === 'proposal').length,
      },
      failureRateByProvider: Object.fromEntries(
        [...byProvider].map(([k, v]) => [k, ratio(v.failed, v.total) ?? 0]),
      ),
      fallbackRate: ratio(finished.filter((r) => r.fallbackUsed).length, finished.length) ?? 0,
      verifiedRate: ratio(verified, total),
      helpfulRate: helpfulRate(rows),
      conversionRate: ratio(
        completedAdvice.filter((r) => r._count.applications > 0).length,
        completedAdvice.length,
      ),
      daily: dailyRequests(rows),
    }
  }

  /** 채팅 묶음(008 FR-025): 권고와 따로 센다 */
  private async chat(period: Period) {
    const turns = await this.db.client.aiChatTurn.findMany({
      where: { createdAt: period },
      select: { status: true, verifiedRate: true, feedback: true, startedAt: true, finishedAt: true },
    })
    const ended = turns.filter((r) => r.status !== 'streaming')
    const failed = turns.filter((r) => r.status === 'failed').length
    const durations = ended.flatMap((r) =>
      r.finishedAt ? [r.finishedAt.getTime() - r.startedAt.getTime()] : [],
    )
    const avgMs = average(durations)
    return {
      turns: turns.length,
      completed: turns.filter((r) => r.status === 'completed').length,
      stopped: turns.filter((r) => r.status === 'stopped').length,
      failed,
      failureRate: ratio(failed, ended.length) ?? 0,
      avgVerifiedRate: average(ended.flatMap((r) => (r.verifiedRate === null ? [] : [r.verifiedRate]))),
      avgMs: avgMs === null ? null : Math.round(avgMs),
      helpfulRate: helpfulRate(turns),
    }
  }

  /** AI 배치 묶음(009 FR-017) */
  private async layout(period: Period) {
    const surfaces = await this.db.client.aiAdviceSurface.findMany({
      where: { createdAt: period },
      select: { fallback: true, fallbackReason: true, dropped: true },
    })
    const fallbackByReason: Record<string, number> = {}
    const droppedByReason: Record<string, number> = {}
    for (const row of surfaces) {
      if (row.fallbackReason) addCount(fallbackByReason, row.fallbackReason)
      for (const [reason, n] of Object.entries(row.dropped as Record<string, number>))
        addCount(droppedByReason, reason, n)
    }
    return {
      surfaces: surfaces.length,
      aiLayoutRate: ratio(surfaces.filter((r) => !r.fallback).length, surfaces.length),
      fallbackByReason,
      droppedByReason,
    }
  }

  /** 보정 판정 묶음(011 FR-004): 기능별 호출·실패·지연·입력 토큰 */
  private async judgments(period: Period) {
    const rows = await this.db.client.aiJudgment.findMany({
      where: { createdAt: period },
      select: { feature: true, ok: true, latencyMs: true, inputTokens: true },
    })
    const byFeature = JUDGE_FEATURES.map((feature) => {
      const mine = rows.filter((r) => r.feature === feature)
      const ok = mine.filter((r) => r.ok)
      const avgMs = average(ok.map((r) => r.latencyMs))
      return {
        feature,
        calls: mine.length,
        failed: mine.length - ok.length,
        avgMs: avgMs === null ? null : Math.round(avgMs),
        p95Ms: p95(ok.map((r) => r.latencyMs)),
        inputTokens: sum(mine.map((r) => r.inputTokens)),
      }
    })
    const ok = rows.filter((r) => r.ok)
    return {
      calls: rows.length,
      failureRate: ratio(rows.length - ok.length, rows.length) ?? 0,
      p95Ms: p95(ok.map((r) => r.latencyMs)),
      inputTokens: sum(rows.map((r) => r.inputTokens)),
      byFeature,
    }
  }
}

function periodOf(range: { from: string; to: string }): Period {
  const gte = kstDayStartOf(range.from)
  const lt = new Date(kstDayStartOf(range.to).getTime() + DAY_MS)
  if (!(gte < lt))
    throw new DomainError('validation', '기간 오류', {
      errors: [{ field: 'from', message: '시작일이 종료일보다 늦습니다' }],
    })
  return { gte, lt }
}

function dailyRequests(
  rows: readonly { createdAt: Date; advice: { citationTotal: number; citationVerified: number } | null }[],
) {
  const daily = new Map<string, { requests: number; total: number; verified: number }>()
  for (const r of rows) {
    const day = kstToday(r.createdAt)
    const cur = daily.get(day) ?? { requests: 0, total: 0, verified: 0 }
    cur.requests += 1
    cur.total += r.advice?.citationTotal ?? 0
    cur.verified += r.advice?.citationVerified ?? 0
    daily.set(day, cur)
  }
  return [...daily]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({ date, requests: v.requests, verifiedRate: ratio(v.verified, v.total) }))
}
