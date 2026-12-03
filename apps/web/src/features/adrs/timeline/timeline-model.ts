import type { Schemas } from '@tig/api-client'
import { formatKstDate } from '@/shared/lib/datetime'
import { routes, withQuery } from '@/shared/lib/routes'
import { paramReader, type SearchParams } from '@/shared/lib/search-params'

export type TimelineEvent = Schemas['AdrTimelineEventDto']
export type EventKind = TimelineEvent['kind']
export type TargetKind = 'system' | 'technology'
export type TimelineTarget = { kind: TargetKind; id: string; name: string }
export type Suggestion = { id: string; name: string; count: number }

export const TARGET_KINDS = ['technology', 'system'] as const satisfies readonly TargetKind[]
export const VIEWS = ['list', 'table'] as const
export type TimelineView = (typeof VIEWS)[number]

export const KIND_TONE: Record<EventKind, string> = {
  approved: 'text-st-accepted',
  superseded: 'text-st-superseded',
  deprecated: 'text-st-deprecated',
}

export function timelineUrl(target: TimelineTarget | null): string {
  if (!target) return routes.adrs.timeline()
  return withQuery(
    routes.adrs.timeline(),
    target.kind === 'system'
      ? { systemId: target.id, systemName: target.name }
      : { technologyId: target.id, technologyName: target.name },
  )
}

export function timelineTargetFrom(query: SearchParams): TimelineTarget | null {
  const one = paramReader(query)
  const systemId = one('systemId')
  const technologyId = one('technologyId')
  if (systemId) return { kind: 'system', id: systemId, name: one('systemName') ?? '' }
  if (technologyId) return { kind: 'technology', id: technologyId, name: one('technologyName') ?? '' }
  return null
}

export const eventKey = (event: TimelineEvent) => `${event.kind}-${event.code}-${event.versionNo ?? ''}`

export function groupByDay(newestFirst: TimelineEvent[]): Map<string, TimelineEvent[]> {
  const byDate = new Map<string, TimelineEvent[]>()
  for (const event of newestFirst) {
    const day = formatKstDate(event.at)
    byDate.set(day, [...(byDate.get(day) ?? []), event])
  }
  return byDate
}

export function summarize(events: TimelineEvent[]) {
  const count = (kind: EventKind) => events.filter((e) => e.kind === kind).length
  const first = events[0]
  const last = events.at(-1)
  const from = first ? formatKstDate(first.at) : null
  const to = last ? formatKstDate(last.at) : null
  return {
    adrs: new Set(events.map((e) => e.code)).size,
    approved: count('approved'),
    superseded: count('superseded'),
    deprecated: count('deprecated'),
    range: from && to ? (from === to ? from : `${from} – ${to}`) : null,
  }
}

export function topRefs(refsOfEach: { id: string; name: string }[][], limit: number): Suggestion[] {
  const counts = new Map<string, Suggestion>()
  for (const refs of refsOfEach)
    for (const ref of refs) counts.set(ref.id, { ...ref, count: (counts.get(ref.id)?.count ?? 0) + 1 })
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit)
}
