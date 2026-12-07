import { LEVELS, type BaselineLevel } from '@/shared/ui/level-badge'

/** 그림 한 변(viewBox) — 가운데가 원점 */
export const RADAR_SIZE = 720
export const RADAR_RADIUS = 320
/** 가장 안쪽 고리 안 반지름 — 가운데 빈 원(표준 고리가 너무 좁지 않게) */
const CORE = 36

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

/** 고리 i의 안·바깥 반지름. 가운데가 표준, 바깥이 금지 */
export function ringBounds(level: BaselineLevel): { inner: number; outer: number } {
  const i = LEVELS.indexOf(level)
  const band = (RADAR_RADIUS - CORE) / LEVELS.length
  return { inner: CORE + band * i, outer: CORE + band * (i + 1) }
}

/** 대분류마다 같은 각도의 부채꼴(받은 순서대로) */
export function sectorsOf(keys: readonly string[]): Sector[] {
  const step = (2 * Math.PI) / Math.max(1, keys.length)
  return keys.map((key, i) => ({ key, start: step * i, end: step * (i + 1) }))
}

/** 12시 방향 0, 시계 방향 각도 → 좌표 */
export function polar(angle: number, radius: number): { x: number; y: number } {
  return { x: Math.sin(angle) * radius, y: -Math.cos(angle) * radius }
}

/**
 * 부채꼴 × 고리 칸마다 점을 고르게 편다(같은 입력이면 늘 같은 자리 — 새로 그려도 점이 뛰지 않게).
 * 칸 안을 각도 방향 열 × 반지름 방향 줄의 격자로 나누고 가장자리에서 띄운다
 */
export function layoutBlips(blips: readonly BlipInput[], sectors: readonly Sector[]): Blip[] {
  const cells = new Map<string, BlipInput[]>()
  for (const b of blips) {
    const key = `${b.sector}|${b.level}`
    cells.set(key, [...(cells.get(key) ?? []), b])
  }
  const out: Blip[] = []
  for (const [key, list] of cells) {
    const [sectorKey, level] = key.split('|') as [string, BaselineLevel]
    const sector = sectors.find((s) => s.key === sectorKey)
    if (!sector) continue
    const { inner, outer } = ringBounds(level)
    const sorted = [...list].sort((a, b) => a.id.localeCompare(b.id))
    const rows = Math.max(1, Math.min(3, Math.ceil(Math.sqrt(sorted.length / 3))))
    const cols = Math.ceil(sorted.length / rows)
    const pad = 0.12
    sorted.forEach((b, i) => {
      const row = i % rows
      const col = Math.floor(i / rows)
      // 줄마다 반 칸 어긋나게 — 점이 한 줄로 늘어서지 않게
      const shift = rows > 1 && row % 2 === 1 ? 0.5 : 0
      const at = Math.min(1, (col + 0.5 + shift) / (cols + (rows > 1 ? 0.5 : 0)))
      const angle = sector.start + (sector.end - sector.start) * (pad + (1 - 2 * pad) * at)
      const radius = inner + (outer - inner) * ((row + 1) / (rows + 1))
      out.push({ ...b, ...polar(angle, radius) })
    })
  }
  return out
}

/** 점 반지름: 쓰는 시스템이 많을수록 크게(면적 비례, 위아래 한도) */
export const blipRadius = (systems: number): number => Math.min(15, 6 + Math.sqrt(systems) * 3)
