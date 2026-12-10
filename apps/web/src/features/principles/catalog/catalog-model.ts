import type { Schemas } from '@tig/api-client'
import { actionableText } from '../body/body-model'

export type CatalogArea = Schemas['CatalogAreaDto']
export type CatalogEntry = CatalogArea['principles'][number]

/** 영역 원칙이 이 수 이하면 옆 목차 대신 위쪽 가로 목차로 읽는다(빈 목차 칸이 생기지 않게) */
export const FEW_ENTRIES = 3
export const SEARCH_MAX = 100

export const twoDigits = (n: number) => String(n).padStart(2, '0')

export function bodyText(entry: CatalogEntry): string {
  return entry.actionable
    ? actionableText(entry.actionable)
    : [entry.statement, entry.rationale, entry.implications].join(' ')
}

export function matches(entry: CatalogEntry, needle: string): boolean {
  if (!needle) return true
  return [entry.code, entry.name, bodyText(entry)].some((text) => text.toLowerCase().includes(needle))
}

type ProjectRef = NonNullable<CatalogEntry['project']>

/** 067 프로젝트 필터: all, none(프로젝트 없음), `부문/코드` */
export function inProject(entry: Pick<CatalogEntry, 'project'>, filter: string): boolean {
  if (filter === 'all') return true
  if (filter === 'none') return entry.project === null
  return entry.project !== null && `${entry.project.division}/${entry.project.code}` === filter
}

/** 카탈로그에 나온 프로젝트(이름순, 겹침 없이) */
export function projectOptionsOf(areas: readonly CatalogArea[]): ProjectRef[] {
  const seen = new Map<string, ProjectRef>()
  for (const p of areas.flatMap((a) => a.principles))
    if (p.project) seen.set(`${p.project.division}/${p.project.code}`, p.project)
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, 'ko'))
}

export interface TocGroup {
  label: string
  entries: CatalogEntry[]
}

/** 기술 카테고리가 붙은 원칙이 하나라도 있으면 카테고리별로 묶고, 없으면 한 묶음(카탈로그 순서) */
export function groupByCategory(
  all: CatalogEntry[],
  shown: CatalogEntry[],
  categories: Record<string, string> | undefined,
  uncategorized: string,
): TocGroup[] {
  const byTerm = all.some((p) => categories?.[p.code])
  const keyOf = (p: CatalogEntry) => (byTerm ? (categories?.[p.code] ?? uncategorized) : '')
  const groups = new Map<string, CatalogEntry[]>()
  for (const p of shown) groups.set(keyOf(p), [...(groups.get(keyOf(p)) ?? []), p])
  return [...groups].map(([label, entries]) => ({ label, entries }))
}
