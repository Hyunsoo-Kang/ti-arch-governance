import type { z } from 'zod'

/** 고친 자리(경로·종류만 — 모델이 쓴 내용은 남기지 않는다) */
export interface Repair {
  path: string
  fix: 'clipped' | 'trimmed_list' | 'dropped_item' | 'dropped_field' | 'decoded_json'
}

export type LenientResult<T> =
  | { ok: true; data: T; repairs: Repair[] }
  | { ok: false; issues: { path: string; code: string }[]; repairs: Repair[] }

const MAX_ROUNDS = 8

type Path = readonly PropertyKey[]
const label = (path: Path) => path.map(String).join('.') || '(root)'

function parentOf(root: unknown, path: Path): unknown {
  let cur = root
  for (const key of path.slice(0, -1)) {
    if (typeof cur !== 'object' || cur === null) return undefined
    cur = (cur as Record<PropertyKey, unknown>)[key]
  }
  return cur
}

function getAt(root: unknown, path: Path): unknown {
  const parent = parentOf(root, path)
  const key = path.at(-1)
  return typeof parent === 'object' && parent !== null && key !== undefined
    ? (parent as Record<PropertyKey, unknown>)[key]
    : undefined
}

function setAt(root: unknown, path: Path, value: unknown): void {
  const parent = parentOf(root, path)
  const key = path.at(-1)
  if (typeof parent === 'object' && parent !== null && key !== undefined)
    (parent as Record<PropertyKey, unknown>)[key] = value
}

/** 경로에서 가장 깊은 배열 항목 자리(없으면 -1) */
const lastIndexAt = (path: Path) => path.findLastIndex((k) => typeof k === 'number')

/**
 * 모델 제출을 읽을 때 작은 형식 위반 하나로 몇 분짜리 조사를 통째로 버리지 않는다(047).
 * 넘친 글자는 자르고, 넘친 목록은 앞에서부터 남기고, 깨진 목록 항목은 그 항목만 빼고, 선택 필드는 지운다.
 * 배열·객체를 JSON 글자로 보낸 경우는 풀어 읽는다. 루트에서 필수 값이 깨지면 실패로 둔다.
 */
export function parseLenient<T>(schema: z.ZodType<T>, raw: unknown): LenientResult<T> {
  const value: unknown = structuredClone(raw)
  const repairs: Repair[] = []
  let last: z.core.$ZodIssue[] = []
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const parsed = schema.safeParse(value)
    if (parsed.success) return { ok: true, data: parsed.data, repairs }
    last = parsed.error.issues
    // 같은 배열에서 여러 항목을 뺄 때 앞 번호가 밀리지 않게 뒤에서부터
    const drops = new Map<string, { path: Path; index: number }>()
    let changed = false
    for (const issue of last) {
      const path = issue.path
      const here = getAt(value, path)
      if (issue.code === 'invalid_type' && typeof here === 'string' && /^\s*[[{]/.test(here)) {
        try {
          setAt(value, path, JSON.parse(here))
          repairs.push({ path: label(path), fix: 'decoded_json' })
          changed = true
          continue
        } catch {
          // 풀리지 않으면 아래에서 항목·필드를 뺀다
        }
      }
      if (issue.code === 'too_big' && typeof issue.maximum === 'number') {
        if (typeof here === 'string') {
          setAt(value, path, here.slice(0, issue.maximum))
          repairs.push({ path: label(path), fix: 'clipped' })
          changed = true
          continue
        }
        if (Array.isArray(here)) {
          setAt(value, path, here.slice(0, issue.maximum))
          repairs.push({ path: label(path), fix: 'trimmed_list' })
          changed = true
          continue
        }
      }
      const at = lastIndexAt(path)
      if (at >= 0) {
        const listPath = path.slice(0, at)
        const index = path[at] as number
        drops.set(`${label(listPath)}#${index}`, { path: listPath, index })
        continue
      }
      // 루트 객체의 선택 필드는 지운다 — 필수 필드면 다시 검사에서 실패로 남는다
      if (path.length === 1 && typeof path[0] === 'string' && typeof value === 'object' && value !== null) {
        const record = value as Record<string, unknown>
        if (path[0] in record) {
          Reflect.deleteProperty(record, path[0])
          repairs.push({ path: label(path), fix: 'dropped_field' })
          changed = true
        }
      }
    }
    for (const { path, index } of [...drops.values()].sort((a, b) => b.index - a.index)) {
      const list = getAt(value, path)
      if (Array.isArray(list) && index < list.length) {
        list.splice(index, 1)
        repairs.push({ path: `${label(path)}.${index}`, fix: 'dropped_item' })
        changed = true
      }
    }
    if (!changed) break
  }
  return {
    ok: false,
    issues: last.map((i) => ({ path: label(i.path), code: i.code })),
    repairs,
  }
}
