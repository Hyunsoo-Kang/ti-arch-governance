/**
 * 홈 대시보드 작업 대기열: 할 일을 급한 순서의 묶음으로 나누고 기한(SLA) 표시를 정한다.
 * 서버가 요청 시각 기준으로 한 번 계산해 클라이언트 대기열에 넘긴다(시계 차이로 화면이 어긋나지 않게).
 */

export const BUCKETS = ['overdue', 'soon', 'turn', 'watch'] as const
export type Bucket = (typeof BUCKETS)[number]

/** 영역 코드: 원칙·기준선·ADR·리뷰·컴플라이언스, 그 밖(역할 요청 등)은 SYS */
export type Domain = 'PRN' | 'BSL' | 'ADR' | 'REV' | 'CMP' | 'SYS'

type Sla =
  | { kind: 'late'; days: number }
  | { kind: 'today' }
  | { kind: 'due'; days: number }
  | { kind: 'waiting'; days: number }
  | { kind: 'new' }

/** 칩 색: late(넘김) · warn(곧/오래 기다림) · calm(여유 있는 기한) · quiet(참고) */
export type SlaTone = 'late' | 'warn' | 'calm' | 'quiet'

export interface WorkItemLike {
  id: string
  kind: string
  reason: string
  source: string | null
  link: string | null
  dueAt: string | null
  createdAt: string
}

export interface QueueRow {
  id: string
  kind: string
  reason: string
  source: string | null
  link: string | null
  domain: Domain
  bucket: Bucket
  sla: Sla
  tone: SlaTone
  /** 정렬 기준 시각(기한 또는 받은 때, ms) */
  at: number
}

/** 이 날수 안에 기한이 오면 "임박" */
const SOON_DAYS = 7
const DAY_MS = 86_400_000
const KST_OFFSET_MS = 9 * 3_600_000

/** 내가 처리해야 끝나는 일(결재·검토 차례, 배정, 반려 후 보완, 역할 요청 등) */
const TURN_SUFFIX = /(_review|_stage_turn|_reviewer_needed|_rejected|_assigned|_reopened|_resolved)$/
const TURN_KINDS = new Set([
  'role_request',
  'needs_review',
  'adr_proposal_waiting',
  'cmp_self_submitted',
  'cmp_self_returned',
  'cmp_due',
  'cmp_stale',
  'rev_finding_due',
  'cmp_action_due',
  'baseline_sunset_passed',
])

const PREFIX: Record<string, Domain> = {
  principle: 'PRN',
  baseline: 'BSL',
  adr: 'ADR',
  rev: 'REV',
  cmp: 'CMP',
}

/** KST 달력 날짜 번호(자정 기준으로 하루가 바뀐다) */
export function kstDay(ms: number): number {
  return Math.floor((ms + KST_OFFSET_MS) / DAY_MS)
}

/** 그날 KST 자정(ms) */
export function kstMidnight(ms: number): number {
  return kstDay(ms) * DAY_MS - KST_OFFSET_MS
}

/** KST 날짜(YYYY-MM-DD)까지 남은 날(오늘 0, 지났으면 음수) */
export function daysUntil(day: string, now: number): number {
  return kstDay(Date.parse(`${day.slice(0, 10)}T00:00:00+09:00`)) - kstDay(now)
}

export function domainOf(item: Pick<WorkItemLike, 'kind' | 'source'>): Domain {
  const code = item.source?.match(/^(PRN|BSL|ADR|REV|CMP)-/)?.[1]
  if (code) return code as Domain
  return PREFIX[item.kind.split('_')[0] ?? ''] ?? 'SYS'
}

export function slaOf(item: Pick<WorkItemLike, 'dueAt' | 'createdAt'>, now: number): Sla {
  if (item.dueAt) {
    const due = new Date(item.dueAt).getTime()
    const days = kstDay(due) - kstDay(now)
    if (due < now) return { kind: 'late', days: Math.max(1, -days) }
    return days <= 0 ? { kind: 'today' } : { kind: 'due', days }
  }
  const waited = kstDay(now) - kstDay(new Date(item.createdAt).getTime())
  return waited <= 0 ? { kind: 'new' } : { kind: 'waiting', days: waited }
}

function bucketOf(item: WorkItemLike, sla: Sla): Bucket {
  if (sla.kind === 'late') return 'overdue'
  if (sla.kind === 'today' || (sla.kind === 'due' && sla.days <= SOON_DAYS)) return 'soon'
  if (TURN_KINDS.has(item.kind) || TURN_SUFFIX.test(item.kind)) return 'turn'
  return 'watch'
}

function toneOf(sla: Sla, bucket: Bucket): SlaTone {
  switch (sla.kind) {
    case 'late':
      return 'late'
    case 'today':
      return 'warn'
    case 'due':
      return sla.days <= 2 ? 'warn' : 'calm'
    case 'waiting':
      return bucket === 'turn' && sla.days >= 3 ? 'warn' : 'quiet'
    default:
      return 'quiet'
  }
}

/** 같은 대상의 배정·임박 할 일이 겹치면 하나만(링크 기준, 더 급한 쪽을 남긴다) */
function dedupe(rows: QueueRow[]): QueueRow[] {
  const seen = new Set<string>()
  return rows.filter((row) => {
    const key = row.link ? `${row.link}#${row.kind.replace(/_(due|assigned)$/, '')}` : row.id
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** 묶음 순서(넘김 → 임박 → 내 차례 → 참고), 묶음 안에서는 기한이 이른 것·오래 기다린 것이 먼저 */
export function toQueue(items: readonly WorkItemLike[], now: number): QueueRow[] {
  const rows = items.map((item): QueueRow => {
    const sla = slaOf(item, now)
    const bucket = bucketOf(item, sla)
    return {
      id: item.id,
      kind: item.kind,
      reason: item.reason,
      source: item.source,
      link: item.link,
      domain: domainOf(item),
      bucket,
      sla,
      tone: toneOf(sla, bucket),
      at: new Date(item.dueAt ?? item.createdAt).getTime(),
    }
  })
  rows.sort((a, b) => BUCKETS.indexOf(a.bucket) - BUCKETS.indexOf(b.bucket) || a.at - b.at)
  return dedupe(rows)
}

/** 최근 n일 동안 날마다 들어온 할 일 수(오래된 날 → 오늘) */
export function arrivals(
  items: readonly Pick<WorkItemLike, 'createdAt'>[],
  now: number,
  days = 14,
): number[] {
  const today = kstDay(now)
  const counts = Array.from({ length: days }, () => 0)
  for (const item of items) {
    const ago = today - kstDay(new Date(item.createdAt).getTime())
    if (ago >= 0 && ago < days) counts[days - 1 - ago] = (counts[days - 1 - ago] ?? 0) + 1
  }
  return counts
}
