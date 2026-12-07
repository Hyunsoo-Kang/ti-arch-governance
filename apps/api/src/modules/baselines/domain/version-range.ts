import { invalidField } from '../../../shared/errors/domain-error.js'

const VERSION = /^\d{1,6}(\.\d{1,6}){0,3}$/
const PARTS = 4
const OPEN_PART = 1_000_000

export interface VersionRange {
  min: string | null
  max: string | null
}

/** 버전 문자열을 정리한다. "3.x", "3.*"는 "3"으로 받는다(최대로 쓰면 3.x 전체). */
export function checkVersion(field: string, raw: string | null | undefined): string | null {
  const trimmed = (raw ?? '').trim().replace(/(\.(x|X|\*))+$/, '')
  if (trimmed.length === 0) return null
  if (!VERSION.test(trimmed))
    throw invalidField(field, '버전은 숫자와 점으로 최대 4단계입니다(예: 17, 3.2.1)')
  return trimmed
}

function parts(version: string): number[] {
  return version.split('.').map(Number)
}

/** 비교용 키. 최소는 빈 자리를 0으로, 최대는 빈 자리를 끝없이(그 단계 전체)로 채운다. */
export function minKey(min: string | null): number[] | null {
  if (min === null) return null
  const p = parts(min)
  return [...p, ...Array<number>(PARTS - p.length).fill(0)]
}

export function maxKey(max: string | null): number[] | null {
  if (max === null) return null
  const p = parts(max)
  return [...p, ...Array<number>(PARTS - p.length).fill(OPEN_PART)]
}

function compare(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < PARTS; i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}

export function checkRange(range: VersionRange, field = 'version'): VersionRange {
  const min = checkVersion(`${field}.min`, range.min)
  const max = checkVersion(`${field}.max`, range.max)
  const lo = minKey(min)
  const hi = maxKey(max)
  if (lo && hi && compare(lo, hi) > 0)
    throw invalidField(`${field}.min`, '최소 버전이 최대 버전보다 클 수 없습니다')
  return { min, max }
}

/** 두 범위가 한 버전이라도 함께 덮으면 true. 비어 있는 쪽은 끝없이 열린 것으로 본다. */
export function overlaps(a: VersionRange, b: VersionRange): boolean {
  const aLo = minKey(a.min) ?? [0, 0, 0, 0]
  const bLo = minKey(b.min) ?? [0, 0, 0, 0]
  const aHi = maxKey(a.max)
  const bHi = maxKey(b.max)
  const loMax = compare(aLo, bLo) >= 0 ? aLo : bLo
  const hiMin = !aHi ? bHi : !bHi ? aHi : compare(aHi, bHi) <= 0 ? aHi : bHi
  return hiMin === null || compare(loMax, hiMin) <= 0
}

/**
 * 설치 버전(예: "19.21", "8.0.392", "5.0.0.6-fix1")이 범위 안인지. 앞쪽 숫자 4단계까지만 본다. 숫자로 시작하지 않으면 false.
 */
export function containsVersion(range: VersionRange, version: string): boolean {
  const head = /^\d{1,6}(\.\d{1,6}){0,3}/.exec(version.trim())?.[0]
  if (!head) return false
  const key = minKey(head) ?? [0, 0, 0, 0]
  const lo = minKey(range.min)
  const hi = maxKey(range.max)
  return (lo === null || compare(lo, key) <= 0) && (hi === null || compare(key, hi) <= 0)
}

export function rangeLabel(range: VersionRange): string {
  if (range.min && range.max) return range.min === range.max ? range.max : `${range.min} ~ ${range.max}`
  if (range.min) return `${range.min} 이상`
  if (range.max) return `${range.max} 이하`
  return '모든 버전'
}
