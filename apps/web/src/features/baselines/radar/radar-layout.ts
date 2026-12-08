import { LEVELS, type BaselineLevel } from '@/shared/ui/level-badge'

/** 그림 한 변(viewBox) — 가운데가 원점 */
export const RADAR_SIZE = 720
export const RADAR_RADIUS = 320
/** 가장 안쪽 고리 안 반지름 — 가운데 빈 원 */
const CORE = 24
/** 점이 없어도 고리·부채꼴이 갖는 최소 몫(이름과 빈 칸이 보이게) */
const MIN_RING = 34
const MIN_SECTOR_SHARE = 0.5

export interface BlipInput {
  id: string
  sector: string
  level: BaselineLevel
}

export interface Blip extends BlipInput {
  x: number
  y: number
}

export interface Sector {
  key: string
  /** 라디안, 12시 방향이 0, 시계 방향 */
  start: number
  end: number
}

export type Rings = Record<BaselineLevel, { inner: number; outer: number }>

export interface RadarLayout {
  rings: Rings
  sectors: Sector[]
  blips: Blip[]
}

/**
 * 고리 너비를 점 수에 맞춘다: 표준에 기술이 몰리면 표준 고리가 넓어진다(최소 너비는 지킨다).
 * 가운데가 표준, 바깥이 금지
 */
export function ringsOf(blips: readonly BlipInput[]): Rings {
  const counts = LEVELS.map((l) => blips.filter((b) => b.level === l).length)
  const total = counts.reduce((a, b) => a + b, 0)
  const free = RADAR_RADIUS - CORE - MIN_RING * LEVELS.length
  let at = CORE
  const rings = {} as Rings
  LEVELS.forEach((level, i) => {
    // 점 수에 비례(최소 너비 위에) — 기술이 몰린 고리에 자리를 준다
    const share = total === 0 ? 1 / LEVELS.length : (counts[i] ?? 0) / total
    const width = MIN_RING + free * share
    rings[level] = { inner: at, outer: at + width }
    at += width
  })
  return rings
}

/** 대분류마다 부채꼴 — 점이 많은 대분류가 더 넓다(받은 순서대로) */
export function sectorsOf(keys: readonly string[], blips: readonly BlipInput[] = []): Sector[] {
  const weights = keys.map((k) => MIN_SECTOR_SHARE + blips.filter((b) => b.sector === k).length)
  const sum = weights.reduce((a, b) => a + b, 0) || 1
  let at = 0
  return keys.map((key, i) => {
    const span = (2 * Math.PI * (weights[i] ?? 0)) / sum
    const sector = { key, start: at, end: at + span }
    at += span
    return sector
  })
}

/** 12시 방향 0, 시계 방향 각도 → 좌표 */
export function polar(angle: number, radius: number): { x: number; y: number } {
  return { x: Math.sin(angle) * radius, y: -Math.cos(angle) * radius }
}

/** 점 사이 최소 간격(이름까지 생각한 반지름 방향 줄 높이) */
const ROW_GAP = 30

/**
 * 부채꼴 × 고리 칸마다 점을 고르게 편다(같은 입력이면 늘 같은 자리 — 새로 그려도 점이 뛰지 않게).
 * 칸 안을 반지름 방향 줄(고리 너비만큼) × 각도 방향 열의 격자로 나누고, 줄마다 반 칸 어긋나게
 */
export function layoutRadar(input: readonly BlipInput[], sectorKeys: readonly string[]): RadarLayout {
  const rings = ringsOf(input)
  const sectors = sectorsOf(sectorKeys, input)
  const cells = new Map<string, BlipInput[]>()
  for (const b of input) {
    const key = `${b.sector}|${b.level}`
    cells.set(key, [...(cells.get(key) ?? []), b])
  }
  const blips: Blip[] = []
  for (const [key, list] of cells) {
    const [sectorKey, level] = key.split('|') as [string, BaselineLevel]
    const sector = sectors.find((s) => s.key === sectorKey)
    if (!sector) continue
    const { inner, outer } = rings[level]
    const sorted = [...list].sort((a, b) => a.id.localeCompare(b.id))
    const maxRows = Math.max(1, Math.floor((outer - inner) / ROW_GAP))
    const rows = Math.max(1, Math.min(maxRows, sorted.length))
    const cols = Math.ceil(sorted.length / rows)
    const pad = 0.1
    sorted.forEach((b, i) => {
      const row = i % rows
      const col = Math.floor(i / rows)
      const shift = rows > 1 && row % 2 === 1 ? 0.5 : 0
      const at = Math.min(1, (col + 0.5 + shift) / (cols + (rows > 1 ? 0.5 : 0)))
      const angle = sector.start + (sector.end - sector.start) * (pad + (1 - 2 * pad) * at)
      const radius = inner + (outer - inner) * ((row + 1) / (rows + 1))
      blips.push({ ...b, ...polar(angle, radius) })
    })
  }
  return { rings, sectors, blips }
}

/** 점 반지름: 쓰는 시스템이 많을수록 크게(면적 비례, 위아래 한도) */
export const blipRadius = (systems: number): number => Math.min(18, 7 + Math.sqrt(systems) * 3.5)
